#!/usr/bin/env python3
"""Serve the built Kernel City app (web/dist) read-only on the local network (T19).

    make serve-lan                    # foreground, Ctrl+C stops it
    python3 pipeline/T19/serve_lan.py --root web/dist --port 8090

Standard library only (http.server). What it does and does not do:

- Binds 0.0.0.0:<port> and prints one URL per LAN IPv4 address of this machine.
- GET and HEAD only. Every other method gets 405; there is no upload or write path.
- No directory listings: a directory without index.html is a 404. Paths that
  resolve (through symlinks or "..") outside the root are a 404.
- T17's parts (`*.gz`: the shard, overlay and source packs) are sent as their raw
  gzip bytes, `application/octet-stream`, with **no** Content-Encoding header.
  T17's `gunzip()` sniffs the gzip magic number and inflates them itself, so the
  bytes on the wire are the compressed ones either way.
- Text (html, js, css, svg, json) is gzipped with Content-Encoding when the
  client accepts it, which keeps the first view near 1.4 MB instead of 2.0 MB.
- Hashed Vite assets (`/assets/*`) are cached as immutable; index.html is not.

Note: a plain-http LAN address is not a browser "secure context", so
`crypto.subtle` is missing there and the source pane shows the file without the
blob check (T9 catches that). Over http://localhost the check runs.
"""
from __future__ import annotations

import argparse
import errno
import gzip
import io
import ipaddress
import os
import socket
import subprocess
import sys
import threading
from functools import partial
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

TYPES = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".ico": "image/x-icon",
    ".wasm": "application/wasm",
    ".map": "application/json",
    ".txt": "text/plain; charset=utf-8",
    # T17 parts: raw gzip bytes, inflated by the page (no Content-Encoding).
    ".gz": "application/octet-stream",
}

COMPRESSIBLE = {".html", ".js", ".mjs", ".css", ".svg", ".json", ".map", ".txt"}
_GZ_CACHE: dict[tuple[str, int, int], bytes] = {}
_GZ_LOCK = threading.Lock()


def _gzipped(path: str) -> tuple[bytes, float]:
    """gzip -6 of a text file, cached by (path, mtime, size)."""
    st = os.stat(path)
    key = (path, st.st_mtime_ns, st.st_size)
    with _GZ_LOCK:
        hit = _GZ_CACHE.get(key)
    if hit is None:
        with open(path, "rb") as f:
            hit = gzip.compress(f.read(), compresslevel=6, mtime=0)
        with _GZ_LOCK:
            _GZ_CACHE[key] = hit
    return hit, st.st_mtime


# Interfaces that are never "the LAN": container bridges, VPN-less virtual links.
SKIP_IFACE_PREFIXES = ("lo", "docker", "br-", "veth", "virbr", "cni", "flannel", "podman", "lxc", "vmnet")


class ReadOnlyHandler(SimpleHTTPRequestHandler):
    server_version = "KernelCityLAN/1"
    sys_version = ""

    # ---- methods: GET/HEAD only ----
    def _refuse(self) -> None:
        self.send_response(HTTPStatus.METHOD_NOT_ALLOWED)
        self.send_header("Allow", "GET, HEAD")
        self.send_header("Content-Length", "0")
        self.end_headers()

    do_POST = do_PUT = do_DELETE = do_PATCH = do_OPTIONS = do_CONNECT = do_TRACE = _refuse  # type: ignore[assignment]

    # ---- no listings, nothing outside the root ----
    def list_directory(self, path):  # noqa: D401 - http.server hook
        self.send_error(HTTPStatus.NOT_FOUND, "Not found")
        return None

    def translate_path(self, path: str) -> str:
        p = super().translate_path(path)
        root = os.path.realpath(self.directory)
        real = os.path.realpath(p)
        if real != root and not real.startswith(root + os.sep):
            return os.path.join(root, ".kc-outside-root")  # never exists -> 404
        return p

    def guess_type(self, path) -> str:
        _, ext = os.path.splitext(str(path))
        return TYPES.get(ext.lower(), "application/octet-stream")

    # ---- gzip for text (html/js/css/svg/json); T17's .gz parts are never re-encoded ----
    def send_head(self):
        path = self.translate_path(self.path)
        if os.path.isdir(path) and self.path.split("?", 1)[0].endswith("/"):
            path = os.path.join(path, "index.html")
        ext = os.path.splitext(path)[1].lower()
        if ext not in COMPRESSIBLE or "gzip" not in self.headers.get("Accept-Encoding", "") or not os.path.isfile(path):
            return super().send_head()
        try:
            body, mtime = _gzipped(path)
        except OSError:
            self.send_error(HTTPStatus.NOT_FOUND, "Not found")
            return None
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", TYPES[ext])
        self.send_header("Content-Encoding", "gzip")
        self.send_header("Vary", "Accept-Encoding")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Last-Modified", self.date_time_string(int(mtime)))
        self.end_headers()
        return io.BytesIO(body)

    def end_headers(self) -> None:
        path = self.path.split("?", 1)[0]
        if path.startswith("/assets/"):
            self.send_header("Cache-Control", "public, max-age=31536000, immutable")
        else:
            self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def log_message(self, fmt: str, *args) -> None:
        if not self.server.quiet:  # type: ignore[attr-defined]
            super().log_message(fmt, *args)


_PREFIX: dict[str, str] = {}  # address -> "address/prefixlen" as `ip` reported it


def lan_networks() -> list[str]:
    """The LAN subnets (CIDR) this machine is on, for a firewall rule's `from`."""
    return sorted({str(ipaddress.ip_network(_PREFIX.get(ip, f"{ip}/24"), strict=False)) for _, ip in lan_ipv4()})


def lan_ipv4() -> list[tuple[str, str]]:
    """(interface, address) for each global IPv4 address on a non-virtual interface."""
    found: list[tuple[str, str]] = []
    try:
        out = subprocess.run(["ip", "-4", "-o", "addr", "show"], capture_output=True, text=True, timeout=5).stdout
        for line in out.splitlines():
            parts = line.split()
            if len(parts) < 4 or parts[2] != "inet":
                continue
            iface, addr = parts[1], parts[3].split("/")[0]
            _PREFIX[addr] = parts[3]
            if iface.startswith(SKIP_IFACE_PREFIXES) or ipaddress.ip_address(addr).is_loopback:
                continue
            found.append((iface, addr))
    except (OSError, subprocess.SubprocessError, ValueError):
        pass
    if not found:  # no iproute2: ask the routing table which source address it would use
        try:
            with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
                s.connect(("10.255.255.255", 1))  # UDP connect sends nothing
                addr = s.getsockname()[0]
            if not ipaddress.ip_address(addr).is_loopback:
                found.append(("default", addr))
        except OSError:
            pass
    return found


def _sh(cmd: list[str]) -> tuple[int, str]:
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=5)
        return r.returncode, (r.stdout + r.stderr).strip()
    except (OSError, subprocess.SubprocessError) as e:
        return 127, str(e)


def _conf(path: str, key: str) -> str | None:
    try:
        with open(path, encoding="utf-8") as f:
            for line in f:
                if line.strip().startswith(key + "="):
                    return line.split("=", 1)[1].strip().strip('"')
    except OSError:
        return None
    return None


def firewall_report(port: int) -> list[str]:
    """What can be told, without root, about host firewalls that could drop <port>. Changes nothing."""
    lines: list[str] = []
    subnets = lan_networks()
    src = subnets[0] if subnets else "<your LAN subnet>"
    _, ufw = _sh(["systemctl", "is-active", "ufw"])
    enabled = _conf("/etc/ufw/ufw.conf", "ENABLED")
    policy = _conf("/etc/default/ufw", "DEFAULT_INPUT_POLICY")
    if ufw == "active" or enabled == "yes":
        rc, status = _sh(["ufw", "status"])
        known = status.splitlines()[0] if rc == 0 and status else "rules unreadable without root"
        lines.append(f"ufw: service {ufw or '?'}, ENABLED={enabled}, DEFAULT_INPUT_POLICY={policy} ({known})")
        if policy in ("DROP", "REJECT"):
            lines.append(f"  incoming connections to port {port} are dropped unless a rule allows them. To allow the LAN only:")
            lines.append(f"    sudo ufw allow from {src} to any port {port} proto tcp comment 'Kernel City'")
            lines.append(f"  check: sudo ufw status numbered   undo: sudo ufw delete allow from {src} to any port {port} proto tcp")
    else:
        lines.append(f"ufw: not active ({ufw or 'not installed'})")
    _, fwd = _sh(["systemctl", "is-active", "firewalld"])
    if fwd == "active":
        lines.append("firewalld: active. To allow the port:")
        lines.append(f"    sudo firewall-cmd --add-port={port}/tcp && sudo firewall-cmd --runtime-to-permanent")
    else:
        lines.append(f"firewalld: not active ({fwd or 'not installed'})")
    _, nft = _sh(["systemctl", "is-active", "nftables"])
    lines.append(f"nftables service: {nft or 'not installed'} (an active ufw loads its own kernel rules regardless)")
    return lines


def make_server(root: str, host: str, port: int, quiet: bool = False) -> ThreadingHTTPServer:
    handler = partial(ReadOnlyHandler, directory=root)
    ThreadingHTTPServer.allow_reuse_address = True
    srv = ThreadingHTTPServer((host, port), handler)
    srv.daemon_threads = True
    srv.quiet = quiet  # type: ignore[attr-defined]
    return srv


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--root", default="web/dist")
    ap.add_argument("--host", default="0.0.0.0")
    ap.add_argument("--port", type=int, default=8090)
    ap.add_argument("--quiet", action="store_true", help="no per-request log lines")
    ap.add_argument("--check-firewall", action="store_true", help="report host firewall state for --port and exit")
    ap.add_argument("--print-urls", action="store_true", help="print the LAN URLs for --port and exit")
    a = ap.parse_args(argv)

    if a.check_firewall:
        print("\n".join(firewall_report(a.port)))
        return 0
    if a.print_urls:
        for _, ip in lan_ipv4():
            print(f"http://{ip}:{a.port}/")
        return 0

    root = os.path.realpath(a.root)
    if not os.path.isfile(os.path.join(root, "index.html")):
        print(f"serve-lan: {a.root}/index.html not found. Build first: make build-T19", file=sys.stderr)
        return 2
    try:
        srv = make_server(root, a.host, a.port, a.quiet)
    except OSError as e:
        if e.errno == errno.EADDRINUSE:
            print(f"serve-lan: port {a.port} is in use. Pick another: make serve-lan LAN_PORT=<port>", file=sys.stderr)
            return 3
        raise

    print(f"Kernel City (read-only) serving {a.root} on {a.host}:{a.port}")
    print(f"  this machine:  http://localhost:{a.port}/")
    ips = lan_ipv4()
    for iface, ip in ips:
        print(f"  LAN ({iface}):  http://{ip}:{a.port}/")
    if not ips:
        print("  (no LAN IPv4 address found)")
    fw = firewall_report(a.port)
    if any("dropped unless" in line or line.startswith("firewalld: active") for line in fw):
        print("Firewall: other devices may be blocked (nothing was changed):")
        for line in fw:
            print("  " + line)
    print("Ctrl+C to stop.", flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\nstopped.")
    finally:
        srv.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
