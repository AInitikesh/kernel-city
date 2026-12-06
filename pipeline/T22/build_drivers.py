"""T22 stage 2: per-TU driver scans + data/symbols.json + data/calls.json -> data/drivers.json,
and driver-model probe-dispatch edges added to data/calls.json.

Pure Python, runs on the host. The rules live in build() so they can be tested
without libclang.

Drivers
  A driver is a file-scope variable of a "driver structure": `struct device_driver`,
  or a struct embedding one (platform_driver.driver, amba_driver.drv,
  phy_driver.mdiodrv.driver). Each element of an array of them is one driver
  (`module_phy_driver(realtek_drvs)`), id `<file>:<var>#<index>`.
  name     <embedded>.name, else the struct's own `name` (pci_driver, usb_driver, phy_driver)
  probe/remove/shutdown
           the struct's own member, else <embedded>.probe/... (the generic device_driver one)
  matches  <embedded>.of_match_table -> of_device_id.compatible strings,
           <embedded>.acpi_match_table -> acpi_device_id.id, id_table -> *_device_id
           .name strings (or just the entry count for numeric tables such as pci/usb)
  bus      <embedded>.bus in the initialiser, else the bus the registration function
           assigns (`drv->driver.bus = &platform_bus_type` in a function taking
           `struct platform_driver *`)
  build    T2's files.tsv status of the file (builtin / module + module name)
  registration
           calls in function bodies that pass the variable, minus unregister/del calls:
           the callee (e.g. __platform_driver_register), the macro or function written
           at the call (module_platform_driver, platform_driver_register, i2c_add_driver),
           the calling init function (a symbol id, or null when the macro generated it)
           and the initcall macro that names that function (module_init, arch_initcall...)

Probe dispatch ("driver-model" edges)
  For each member call site through a driver structure field (T8's site rule, e.g.
  `drv->probe(dev)` in drivers/base/platform.c:platform_probe) and each driver that
  sets that field: caller -> the driver's function. Unlike T8's over-approximation
  these are per driver (via.table names the driver variable) and have no fan-out
  cap. Also per bus: call_driver_probe -> bus.probe, driver_match_device -> bus.match.
  All kind "indirect", confidence "unconfirmed", source "driver-model". A pair that
  calls.json already has from another source is not added again.

Flows
  Per (bus, registration function): the cheapest call path from the registration
  function to the bus match function and to the probe dispatcher, over direct edges,
  bus-level indirect edges, driver-model edges and callback arguments
  (`bus_for_each_dev(drv->bus, NULL, drv, __driver_attach)`: driver_attach ->
  __driver_attach). Other indirect edges cost more, so an over-approximated edge
  is used only if nothing else connects.
"""
from __future__ import annotations

import heapq
import json
import os
import re
import sys
import time
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "T7"))
sys.path.insert(0, str(HERE.parent / "T8"))


def _load_t7_merge():
    """pipeline/T7/merge.py under another name (this package has no merge module)."""
    import importlib.util
    if "merge_t7" in sys.modules:
        return sys.modules["merge_t7"]
    spec = importlib.util.spec_from_file_location("merge_t7", HERE.parent / "T7" / "merge.py")
    mod = importlib.util.module_from_spec(spec)
    sys.modules["merge_t7"] = mod
    spec.loader.exec_module(mod)
    return mod

SCHEMA_VERSION = "1.0.0"
TOOL = "pipeline/T22/drivers.py"
CALLBACK_FIELDS = ("probe", "remove", "shutdown")
DISPATCH_FIELDS = ("probe", "remove", "shutdown", "match")
UNREG = re.compile(r"unregister|deregister|_del_driver|_remove_driver|_unreg\b|_exit$")
INITCALL = re.compile(r"^(module_init|\w*initcall\w*)$")
PROVENANCE = (
    "T22 driver-model scan: libclang 19 over the {n_tu} .c entries of compile_commands.json ({arch} {config}, "
    "LLVM=1) whose source mentions a driver structure. Driver = file-scope variable of struct device_driver or "
    "a struct embedding one; fields read from its initialiser. Bus = the bus_type the registration function "
    "assigns. Probe dispatch edges: T8's member-call sites through driver-structure fields, linked per driver "
    "(source driver-model, unconfirmed). Build status from T2's files.tsv."
)


def sname(skey: str | None) -> str | None:
    return skey.split("|", 1)[0] if skey else None


def read_status(files_tsv: Path) -> dict[str, tuple[str, str | None]]:
    out = {}
    if not files_tsv.exists():
        return out
    for line in files_tsv.read_text().splitlines():
        if line.startswith("#"):
            continue
        p = line.split("\t")
        if len(p) >= 3:
            out[p[0]] = (p[1], p[2] or None)
    return out


class Resolver:
    """Function name (+ definition seen by the TU) -> symbol id, as T7/T8 do."""

    def __init__(self, symbols: list[dict], units: dict[str, str]):
        self.pick_global = _load_t7_merge().pick_global
        self.key_to_id = {(s["file"], s["name"], s["start_line"]): s["id"] for s in symbols}
        self.global_defs = defaultdict(list)
        for s in symbols:
            if not s["static"]:
                self.global_defs[s["name"]].append(s)
        self.ids = {s["id"] for s in symbols}
        self.units = units

    def fn(self, name, target, static, from_file):
        cid = self.key_to_id.get((target[0], name, target[1])) if target else None
        if cid is None and not static:
            cid = self.pick_global(name, self.units.get(from_file), self.global_defs, self.units)
        return cid

    def caller(self, file, name, start):
        return self.key_to_id.get((file, name, start))

    def by_name(self, name, from_file=None):
        return self.pick_global(name, self.units.get(from_file) if from_file else None, self.global_defs, self.units)


def _value(entry: dict, *paths):
    for p in paths:
        if p is None:
            continue
        v = entry.get(p)
        if v is not None:
            return v, p
    return None, None


def _join(member: str, field: str) -> str:
    return f"{member}.{field}" if member else field


def table_summary(tv: dict | None, kind: str) -> dict:
    """Match table variable -> the strings that matter for matching."""
    if tv is None:
        return {}
    ents = [e for e in tv["entries"] if e]
    out = {"struct": sname(tv["struct"]), "entries": len(ents)}
    if kind == "of":
        out["compatible"] = [e["compatible"]["s"] for e in ents if "s" in e.get("compatible", {})]
    elif kind == "acpi":
        out["ids"] = [e["id"]["s"] for e in ents if "s" in e.get("id", {})]
    else:
        names = [e["name"]["s"] for e in ents if "s" in e.get("name", {})]
        if names:
            out["names"] = names
    return out


def dijkstra(adj: dict, start: str, goals: set, max_cost: int = 60):
    """Cheapest path from start to any goal: [(node, edge_kind_into_node)], or None."""
    dist = {start: 0}
    prev: dict = {}
    pq = [(0, start)]
    while pq:
        d, u = heapq.heappop(pq)
        if d > dist.get(u, 1 << 30):
            continue
        if u in goals and u != start:
            path = [(u, prev[u][1])]
            while path[-1][0] != start:
                p, _ = prev[path[-1][0]]
                path.append((p, prev[p][1] if p in prev else None))
            path.reverse()
            return path
        if d > max_cost:
            break
        for v, w, kind in adj.get(u, ()):
            nd = d + w
            if nd < dist.get(v, 1 << 30):
                dist[v] = nd
                prev[v] = (u, kind)
                heapq.heappush(pq, (nd, v))
    return None


def build(scans: list[dict], symbols: list[dict], calls_edges: list[dict], units: dict[str, str],
          status: dict[str, tuple[str, str | None]]) -> tuple[dict, list[dict], dict]:
    """Returns (drivers document body: buses/drivers/of_declare/flows, driver-model edges, stats)."""
    R = Resolver(symbols, units)
    records: dict[str, str] = {}
    vars_: dict[tuple, dict] = {}
    macros_by_file: dict[str, list] = defaultdict(list)
    regs, fnargs, bus_sets, sites = [], [], [], set()
    seen_reg = set()
    for d in scans:
        for k, r in d["records"].items():
            records[k] = r["member"]
        for v in d["vars"]:
            vars_.setdefault((v["file"], v["name"], v["line"]), v)
        for m in d["macros"]:
            macros_by_file[d["file"]].append(m)
        for r in d["regs"]:
            t = tuple(r)
            if t not in seen_reg:
                seen_reg.add(t)
                regs.append(r)
        fnargs.extend(d["fnargs"])
        bus_sets.extend(d["bus_sets"])
        for s in d["sites"]:
            sites.add(tuple(s))

    by_name = defaultdict(list)
    for v in vars_.values():
        by_name[(v["name"], v["kind"])].append(v)

    def find_var(name, file, line, kinds):
        v = None
        for k in kinds:
            v = vars_.get((file, name, line))
            if v and v["kind"] == k:
                return v
        # declared in a header, defined elsewhere: unique definition by name
        for k in kinds:
            c = by_name.get((name, k), [])
            if len(c) == 1:
                return c[0]
        return None

    # ---- buses
    buses: dict[str, dict] = {}
    bus_by_var: dict[str, str] = {}
    for v in sorted((v for v in vars_.values() if v["kind"] == "bus" and not v["array"]),
                    key=lambda v: (v["file"], v["line"])):
        e = v["entries"][0] if v["entries"] else {}
        name = e.get("name", {}).get("s") or v["name"]
        bid = name if name not in buses else f"{name}@{v['name']}"
        b = {"id": bid, "name": name, "var": v["name"], "file": v["file"], "line": v["line"]}
        for f in ("match", "probe", "remove", "shutdown"):
            x = e.get(f, {}).get("f")
            b[f] = R.fn(x[0], x[1], x[2], v["file"]) if x else None
        b["driver_structs"], b["register"] = [], []
        buses[bid] = b
        bus_by_var.setdefault(v["name"], bid)

    # driver struct -> bus, from `x.bus = &bus` in functions taking that driver struct
    struct_bus: dict[str, Counter] = defaultdict(Counter)
    register_fns: dict[str, set] = defaultdict(set)
    for ffile, fname, fstart, params, bvar, _bf, _bl in bus_sets:
        bid = bus_by_var.get(bvar)
        if not bid:
            continue
        for sk in params:
            struct_bus[sk][bid] += 1
            fid = R.caller(ffile, fname, fstart)
            if fid:
                register_fns[(sk, bid)].add(fid)
    bus_of_struct = {sk: c.most_common(1)[0][0] for sk, c in struct_bus.items()}

    # ---- dispatch sites by (struct key, field)
    site_callers: dict[tuple, list] = defaultdict(list)
    sites_no_caller = 0
    for cfile, cname, cstart, line, skey, field in sorted(sites):
        cid = R.caller(cfile, cname, cstart)
        if cid is None:
            sites_no_caller += 1
            continue
        site_callers[(skey, field)].append((cid, cfile, line))

    # ---- drivers
    drivers: list[dict] = []
    drv_index: dict[tuple, list[int]] = defaultdict(list)  # (file, var, line) -> driver indexes
    unresolved_fns = 0
    for v in sorted((v for v in vars_.values() if v["kind"] == "driver"), key=lambda v: (v["file"], v["line"], v["name"])):
        member = records.get(v["struct"])
        if member is None:
            continue
        for i, e in enumerate(v["entries"]):
            if not e:
                continue
            d = {"id": f"{v['file']}:{v['name']}" + (f"#{i}" if v["array"] else ""),
                 "var": v["name"], "file": v["file"], "line": v["line"], "struct": sname(v["struct"])}
            if v["array"]:
                d["index"] = i
            nm, _ = _value(e, _join(member, "name"), "name")
            d["name"] = nm["s"] if nm and "s" in nm else None
            bvar, _ = _value(e, _join(member, "bus"))
            bid = bus_by_var.get(bvar["v"][0]) if bvar and "v" in bvar else None
            d["bus"] = bid or bus_of_struct.get(v["struct"])
            d["callbacks"] = {}
            for f in CALLBACK_FIELDS:
                x, path = _value(e, f, _join(member, f) if member else None)
                if not x or "f" not in x:
                    d[f] = None
                    continue
                fid = R.fn(x["f"][0], x["f"][1], x["f"][2], v["file"])
                if fid is None:
                    unresolved_fns += 1
                d[f] = fid
                d["callbacks"][f] = {"field": path, "struct_key": x.get("sk"), "name": x["f"][0]}
            for key, kind, out in ((_join(member, "of_match_table"), "of", "of_match"),
                                   (_join(member, "acpi_match_table"), "acpi", "acpi_match"),
                                   ("id_table", "id", "id_table")):
                x = e.get(key)
                if x and "v" in x:
                    tv = find_var(*x["v"], kinds=("table",))
                    t = {"table": x["v"][0], "file": tv["file"] if tv else x["v"][1],
                         "line": tv["line"] if tv else x["v"][2]}
                    t.update(table_summary(tv, kind))
                    d[out] = t
            pm = e.get(_join(member, "pm"))
            if pm and "v" in pm:
                d["pm"] = {"var": pm["v"][0], "file": pm["v"][1], "line": pm["v"][2]}
            st, mod = status.get(v["file"], ("unknown", None))
            d["build"] = st
            if mod:
                d["module"] = mod
            d["registration"] = []
            drv_index[(v["file"], v["name"], v["line"])].append(len(drivers))
            drivers.append(d)

    # groups (arrays of driver pointers) -> member drivers
    group_members: dict[tuple, list[int]] = {}
    for v in vars_.values():
        if v["kind"] != "group":
            continue
        mem = []
        for e in v["entries"]:
            x = e.get("")
            if x and "v" in x:
                tv = find_var(*x["v"], kinds=("driver",))
                if tv:
                    mem += drv_index.get((tv["file"], tv["name"], tv["line"]), [])
        group_members[(v["file"], v["name"], v["line"])] = mem

    # ---- registration
    fnarg_at = defaultdict(list)
    for cfile, cname, cstart, callee, line, fn, tgt, static in fnargs:
        fnarg_at[(cfile, cname, cstart, line)].append((fn, tgt, static))
    n_reg = 0
    for cfile, cname, cstart, spelled, callee, line, token, var, vfile, vline in regs:
        if (callee and UNREG.search(callee)) or (token and UNREG.search(token)):
            continue
        tv = vars_.get((vfile, var, vline)) or find_var(var, vfile, vline, ("driver", "group"))
        if tv is None:
            continue
        key = (tv["file"], tv["name"], tv["line"])
        idx = group_members.get(key) if tv["kind"] == "group" else drv_index.get(key, [])
        if not idx:
            continue
        from_id = R.caller(cfile, cname, cstart) if spelled else None
        callee_id = R.by_name(callee, cfile) if callee else None
        reg = {"how": token or callee, "callee": callee_id, "callee_name": callee, "file": cfile, "line": line,
               "from": from_id, "from_name": cname, "generated": not spelled}
        if tv["kind"] == "group":
            reg["group"] = tv["name"]
        ic = None
        if spelled:
            for m, arg, mline in macros_by_file.get(cfile, []):
                if arg == cname and INITCALL.match(m):
                    ic = {"macro": m, "line": mline}
                    break
        else:
            # module_platform_driver(x) & co expand to module_init (builtin_* to device_initcall)
            ic = {"macro": token, "line": line} if token else None
        reg["initcall"] = ic
        for di in idx:
            drivers[di]["registration"].append(dict(reg))
            # platform_driver_probe(&drv, probe): the probe is passed, not stored
            if drivers[di]["probe"] is None:
                for fn, tgt, static in fnarg_at.get((cfile, cname, cstart, line), []):
                    fid = R.fn(fn, tgt, static, cfile)
                    if fid:
                        drivers[di]["probe"] = fid
                        drivers[di]["callbacks"]["probe"] = {"field": "probe (argument of " + str(callee) + ")",
                                                             "struct_key": None, "name": fn}
                        break
        n_reg += 1

    # struct -> registration functions seen (for flows), and bus link via registration callee
    for (sk, bid), fids in register_fns.items():
        b = buses[bid]
        if sname(sk) not in b["driver_structs"]:
            b["driver_structs"].append(sname(sk))
        for f in sorted(fids):
            if f not in b["register"]:
                b["register"].append(f)

    # ---- driver-model edges
    existing = {(e["caller"], e["callee"]) for e in calls_edges if e.get("source") != "driver-model"}
    acc: dict[tuple, dict] = {}
    acc_sites: dict[tuple, set] = {}
    for d in drivers:
        for f, cb in d["callbacks"].items():
            fid = d[f]
            if fid is None or not cb.get("struct_key"):
                continue
            for cid, cfile, line in site_callers.get((cb["struct_key"], f), []):
                k = (cid, fid)
                if k in acc:
                    if (cfile, line) not in acc_sites[k]:
                        acc_sites[k].add((cfile, line))
                        acc[k]["count"] += 1
                    continue
                acc_sites[k] = {(cfile, line)}
                acc[k] = {"caller": cid, "callee": fid, "callee_name": fid.split(":", 1)[1].split("@")[0],
                          "kind": "indirect", "confidence": "unconfirmed", "file": cfile, "line": line, "count": 1,
                          "via": {"struct": d["struct"], "field": f, "table": d["var"], "table_file": d["file"],
                                  "table_line": d["line"]},
                          "source": "driver-model"}
    for b in buses.values():
        b["dispatch"] = {}
        for f in ("probe", "match", "remove"):
            fid = b[f]
            if not fid:
                continue
            callers = []
            for (skey, field), lst in site_callers.items():
                if field == f and skey.startswith("bus_type|"):
                    for cid, cfile, line in lst:
                        callers.append(cid)
                        k = (cid, fid)
                        if k not in acc:
                            acc[k] = {"caller": cid, "callee": fid, "callee_name": fid.split(":", 1)[1].split("@")[0],
                                      "kind": "indirect", "confidence": "unconfirmed", "file": cfile, "line": line,
                                      "count": 1, "via": {"struct": "bus_type", "field": f, "table": b["var"],
                                                          "table_file": b["file"], "table_line": b["line"]},
                                      "source": "driver-model"}
            b["dispatch"][f] = sorted(set(callers))
        # driver-structure dispatchers of this bus (platform_probe, local_pci_probe, ...)
        for s in b["driver_structs"]:
            for (skey, field), lst in site_callers.items():
                if sname(skey) == s and field in CALLBACK_FIELDS:
                    b["dispatch"].setdefault("driver_" + field, [])
                    b["dispatch"]["driver_" + field] = sorted(set(b["dispatch"]["driver_" + field]) | {c for c, _, _ in lst})
    all_dm = sorted(acc.values(), key=lambda e: (e["caller"], e["callee_name"], e["callee"]))
    new_edges = [e for e in all_dm if (e["caller"], e["callee"]) not in existing]

    # ---- of_declare (IRQCHIP_DECLARE, TIMER_OF_DECLARE, CLK_OF_DECLARE, ... : early OF init, not drivers)
    referenced_tables = {(t["file"], t["table"]) for d in drivers for t in (d.get("of_match"),) if t}
    of_declare = []
    for v in sorted(vars_.values(), key=lambda v: (v["file"], v["line"])):
        if v["kind"] != "table" or sname(v["struct"]) != "of_device_id" or (v["file"], v["name"]) in referenced_tables:
            continue
        if not v["name"].startswith("__of_table_"):
            continue
        macro = next((m for m, _a, ln in macros_by_file.get(v["file"], []) if ln == v["line"]), None)
        for e in v["entries"]:
            c = e.get("compatible", {}).get("s")
            if not c:
                continue
            x = e.get("data", {}).get("f")
            of_declare.append({"name": v["name"][len("__of_table_"):], "macro": macro, "file": v["file"], "line": v["line"],
                               "compatible": c, "init": R.fn(x[0], x[1], x[2], v["file"]) if x else None,
                               "build": status.get(v["file"], ("unknown", None))[0]})

    # ---- flows: registration function -> bus match / probe dispatcher
    adj: dict[str, list] = defaultdict(list)
    bus_fields = {("bus_type", f) for f in ("probe", "match", "remove", "dma_configure")}
    for e in calls_edges:
        if e["callee"] is None or e.get("source") == "driver-model":
            continue
        if e["kind"] == "direct":
            adj[e["caller"]].append((e["callee"], 1, "direct"))
        else:
            via = e.get("via", {})
            cheap = (via.get("struct"), via.get("field")) in bus_fields
            adj[e["caller"]].append((e["callee"], 1 if cheap else 8, "indirect"))
    for e in all_dm:
        adj[e["caller"]].append((e["callee"], 1, "driver-model"))
    for cfile, cname, cstart, callee, line, fn, tgt, static in fnargs:
        cid = R.caller(cfile, cname, cstart)
        fid = R.fn(fn, tgt, static, cfile)
        if cid and fid:
            adj[cid].append((fid, 1, "callback"))

    def fmt(path):
        return [{"symbol": n, "edge": k} for n, k in path] if path else None

    flows = []
    reg_by_bus = defaultdict(set)
    for d in drivers:
        for r in d["registration"]:
            if d["bus"] and r["callee"]:
                reg_by_bus[d["bus"]].add(r["callee"])
    for bid in sorted(buses):
        b = buses[bid]
        starts = sorted(reg_by_bus.get(bid, set()) | set(b["register"]))
        for s in starts:
            f = {"bus": bid, "register": s}
            f["match_path"] = fmt(dijkstra(adj, s, {b["match"]})) if b["match"] else None
            goals = set(b["dispatch"].get("driver_probe", [])) or ({b["probe"]} if b["probe"] else set())
            f["probe_path"] = fmt(dijkstra(adj, s, goals)) if goals else None
            if f["match_path"] or f["probe_path"]:
                flows.append(f)

    bus_list = [buses[k] for k in sorted(buses)]
    stats = {
        "translation_units": len(scans),
        "drivers": len(drivers),
        "drivers_by_struct": dict(Counter(d["struct"] for d in drivers).most_common()),
        "drivers_by_build": dict(Counter(d["build"] for d in drivers).most_common()),
        "drivers_with_bus": sum(1 for d in drivers if d["bus"]),
        "drivers_with_probe": sum(1 for d in drivers if d["probe"]),
        "drivers_with_of_match": sum(1 for d in drivers if d.get("of_match")),
        "drivers_with_acpi_match": sum(1 for d in drivers if d.get("acpi_match")),
        "drivers_with_id_table": sum(1 for d in drivers if d.get("id_table")),
        "drivers_with_registration": sum(1 for d in drivers if d["registration"]),
        "registrations": n_reg,
        "callbacks_unresolved": unresolved_fns,
        "buses": len(bus_list),
        "of_declare": len(of_declare),
        "dispatch_sites_caller_not_a_symbol": sites_no_caller,
        "driver_model_pairs": len(all_dm),
        "driver_model_edges_added": len(new_edges),
        "driver_model_pairs_already_in_calls": len(all_dm) - len(new_edges),
        "flows": len(flows),
    }
    for d in drivers:
        d.pop("callbacks", None) if not d["callbacks"] else None
        for cb in d.get("callbacks", {}).values():
            cb.pop("struct_key", None)
    body = {"buses": bus_list, "drivers": drivers, "of_declare": of_declare, "flows": flows}
    return body, new_edges, stats


build_model = build  # main() has a parameter named build


def merge_edges(calls: dict, edges: list[dict], stats: dict) -> dict:
    """Replace earlier driver-model edges in a calls document with these (idempotent).
    Keeps T7/T8's order: sorted by (caller, callee_name, callee, kind)."""
    kept = [e for e in calls["edges"] if e.get("source") != "driver-model"]
    allx = kept + edges
    allx.sort(key=lambda e: (e["caller"], e["callee_name"], e["callee"] or "", e["kind"]))
    calls["edges"] = allx
    # source "driver-model" is an additive contract change: calls schema_version 1.1
    major, minor, *_ = (calls.get("schema_version", "1.0.0").split(".") + ["0", "0"])[:3]
    if major == "1" and int(minor) < 1:
        calls["schema_version"] = "1.1.0"
    calls["generated_by"]["driver_model"] = {"task": "T22", "tool": TOOL, "stats": {
        k: stats[k] for k in ("driver_model_pairs", "driver_model_edges_added", "driver_model_pairs_already_in_calls")}}
    return calls


def load_scans(build: Path, src: Path, cache: Path) -> tuple[list[dict], int]:
    import extract_tu
    import scan_tu
    entries = json.loads((build / "compile_commands.json").read_text())
    scans, missing = [], 0
    s = str(src)
    for e in entries:
        main = os.path.normpath(os.path.join(e["directory"], e["file"]))
        if not main.startswith(s + "/") or not main.endswith(".c"):
            continue
        rel = main[len(s) + 1:]
        p = cache / scan_tu.cache_name(rel, extract_tu.clang_args(e))
        if p.exists():
            scans.append(json.loads(p.read_text()))
        elif scan_tu.PREFILTER.search(Path(main).read_bytes()):
            missing += 1
    return scans, missing


def write_json(path: Path, doc: dict, indent=None) -> None:
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(doc, indent=indent, separators=None if indent else (",", ":")) + "\n")
    tmp.rename(path)


def main(build: Path, src: Path, cache: Path, files_tsv: Path, data: Path, add_edges: bool = True) -> int:
    merge_t7 = _load_t7_merge()
    t0 = time.time()
    scans, missing = load_scans(build, src, cache)
    print(f"{len(scans)} TU scans in cache, {missing} prefiltered TUs missing")
    if missing:
        print("  run `drivers.py scan` first")
        return 1
    sdoc = json.loads((data / "symbols.json").read_text())
    calls_path = data / "calls.json"
    calls = json.loads(calls_path.read_text())
    units = merge_t7.read_units(files_tsv)
    status = read_status(files_tsv)
    body, edges, stats = build_model(scans, sdoc["symbols"], calls["edges"], units, status)
    b = calls["build"]
    doc = {"contract": "drivers", "schema_version": SCHEMA_VERSION, "kernel": calls["kernel"],
           "build": {k: b[k] for k in ("arch", "config", "compiler") if k in b},
           "generated_by": {"task": "T22", "tool": TOOL,
                            "provenance": PROVENANCE.format(n_tu=len(scans), arch=b["arch"], config=b["config"]),
                            "stats": stats}}
    doc.update(body)
    doc["devicetrees"] = []
    old = data / "drivers.json"
    if old.exists():  # keep the dt step's results across a re-merge
        try:
            prev = json.loads(old.read_text())
            doc["devicetrees"] = prev.get("devicetrees", [])
        except (OSError, json.JSONDecodeError):
            pass
    if doc["devicetrees"]:
        import devicetree
        devicetree.apply_matches(doc)
    write_json(old, doc)
    if add_edges:
        merge_edges(calls, edges, stats)
        write_json(calls_path, calls)
    for k, v in stats.items():
        print(f"  {k}: {v}")
    print(f"wrote {old} ({len(body['drivers'])} drivers, {len(body['buses'])} buses), "
          f"{len(edges) if add_edges else 0} driver-model edges into {calls_path} ({time.time() - t0:.0f}s)")
    return 0
