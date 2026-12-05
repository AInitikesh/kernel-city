"""T8 stage 1: the function-pointer scan, run on each translation unit inside T7's
libclang pass (pipeline/T7/extract_tu.py calls scan() when started with --indirect).

It records two things per TU, both keyed by (struct, field):

  sites    calls through a struct member, e.g. file->f_op->read_iter(...):
           [caller_file, caller_name, caller_start_line, line, struct_key, field]
  assigns  a function stored in a struct member, either in an initialiser
           (`.read_iter = ext4_file_read_iter` in `ext4_file_operations`, nested
           and array initialisers included, positional ones too) or by a plain
           assignment in a function body (`ops->read_iter = fn;`):
           [struct_key, field, fn_name, fn_target, fn_static, table, table_file, table_line]
           fn_target is [file, start_line] of the definition when the TU sees it,
           table is the initialised variable's name (null for an assignment).

struct_key is "<name>|<file of the struct definition>:<line>" so that two structs
with the same name in different files don't mix. Anonymous structs and unions are
named after the nearest named enclosing record (or the typedef of an anonymous one).

Only libclang cursors are touched here; libclang itself is imported by the caller.
"""
from __future__ import annotations

import os

SCAN_VERSION = "t8-1"

_seen: set = set()  # header functions/tables already scanned by this worker


def _rel(name: str, directory: str, src: str) -> str | None:
    p = os.path.normpath(os.path.join(directory, name))
    if p.startswith(src + "/"):
        return p[len(src) + 1:]
    return None


def clean_record_name(spelling: str) -> str | None:
    """'struct file_operations' -> 'file_operations'; None for anonymous records."""
    s = spelling.strip()
    for pre in ("const ", "volatile ", "struct ", "union "):
        if s.startswith(pre):
            s = s[len(pre):]
    if not s or "(" in s or " " in s or "::" in s:
        return None
    return s


class Scanner:
    def __init__(self, ci, directory: str, src: str):
        self.ci = ci
        self.K = ci.CursorKind
        self.directory = directory
        self.src = src
        self.rec_cache: dict = {}

    def rel(self, f) -> str | None:
        return _rel(f.name, self.directory, self.src) if f is not None else None

    # ---- struct naming
    def struct_key(self, field) -> str | None:
        K = self.K
        decl = field.semantic_parent
        for _ in range(8):
            if decl is None or decl.kind not in (K.STRUCT_DECL, K.UNION_DECL):
                return None
            h = decl.hash
            if h in self.rec_cache:
                return self.rec_cache[h]
            name = clean_record_name(decl.spelling) or clean_record_name(decl.type.spelling)
            if name:
                loc = decl.location
                key = f"{name}|{self.rel(loc.file) or '?'}:{loc.line}"
                self.rec_cache[h] = key
                return key
            decl = decl.semantic_parent
        return None

    # ---- expressions
    def fn_refs(self, c, depth: int = 0) -> list:
        """FUNCTION_DECLs an expression evaluates to (through casts, parens, &, ?:)."""
        K = self.K
        if depth > 10:
            return []
        k = c.kind
        if k == K.DECL_REF_EXPR:
            r = c.referenced
            return [r] if r is not None and r.kind == K.FUNCTION_DECL else []
        kids = [ch for ch in c.get_children() if ch.kind != K.TYPE_REF]
        if k in (K.UNEXPOSED_EXPR, K.PAREN_EXPR, K.CSTYLE_CAST_EXPR, K.UNARY_OPERATOR):
            return self.fn_refs(kids[0], depth + 1) if len(kids) == 1 else []
        if k == K.CONDITIONAL_OPERATOR and len(kids) == 3:
            return self.fn_refs(kids[1], depth + 1) + self.fn_refs(kids[2], depth + 1)
        return []

    def strip(self, c):
        K = self.K
        for _ in range(10):
            if c.kind in (K.UNEXPOSED_EXPR, K.PAREN_EXPR):
                kids = list(c.get_children())
                if len(kids) != 1:
                    return c
                c = kids[0]
            else:
                return c
        return c

    def target(self, fn):
        d = fn.get_definition()
        if d is not None and d.extent.start.file is not None:
            trel = self.rel(d.extent.start.file)
            if trel:
                return [trel, d.extent.start.line]
        return None

    def add_assign(self, out, field, fns, table, tfile, tline):
        skey = self.struct_key(field)
        if skey is None:
            return
        static_ = self.ci.StorageClass.STATIC
        for fn in fns:
            name = fn.spelling
            if not name or name.startswith("__builtin"):
                continue
            out.append([skey, field.spelling, name, self.target(fn), fn.storage_class == static_,
                        table, tfile, tline])

    # ---- initialisers
    def walk_init(self, il, out, table, tfile, tline, depth=0):
        K = self.K
        if depth > 12:
            return
        t = il.type.get_canonical()
        fields = list(t.get_fields()) if t.kind == self.ci.TypeKind.RECORD else None
        designated = False
        for i, ch in enumerate(il.get_children()):
            field, val = None, ch
            if ch.kind == K.UNEXPOSED_EXPR:
                kids = list(ch.get_children())
                if len(kids) >= 2:  # designated: designators..., value
                    designated = True
                    val = kids[-1]
                    mrefs = [x for x in kids[:-1] if x.kind == K.MEMBER_REF]
                    if mrefs:
                        field = mrefs[-1].referenced
            if field is None and not designated and fields is not None and i < len(fields):
                field = fields[i]
            v = self.strip(val)
            if v.kind == K.INIT_LIST_EXPR:
                self.walk_init(v, out, table, tfile, tline, depth + 1)
                continue
            if field is None or field.kind != K.FIELD_DECL:
                continue
            fns = self.fn_refs(val)
            if fns:
                self.add_assign(out, field, fns, table, tfile, tline)

    def var_init(self, var, out):
        K = self.K
        loc = var.location
        tfile = self.rel(loc.file)
        if tfile is None:
            return
        for ch in var.get_children():
            if ch.kind == K.INIT_LIST_EXPR:
                self.walk_init(ch, out, var.spelling, tfile, loc.line)

    # ---- function bodies
    def function(self, fn, frel, sites, assigns):
        K = self.K
        assign_op = getattr(self.ci, "BinaryOperator", None)
        fname = fn.location.file.name
        start = fn.extent.start.line
        for c in fn.walk_preorder():
            k = c.kind
            if k == K.CALL_EXPR:
                ref = c.referenced
                if ref is None or ref.kind != K.FIELD_DECL:
                    continue
                loc = c.location
                if loc.file is None or loc.file.name != fname:
                    continue
                skey = self.struct_key(ref)
                if skey:
                    sites.append([frel, fn.spelling, start, loc.line, skey, ref.spelling])
            elif k == K.BINARY_OPERATOR:
                if assign_op is None or c.binary_operator != assign_op.Assign:
                    continue
                kids = list(c.get_children())
                if len(kids) != 2:
                    continue
                lhs = self.strip(kids[0])
                if lhs.kind != K.MEMBER_REF_EXPR:
                    continue
                field = lhs.referenced
                if field is None or field.kind != K.FIELD_DECL:
                    continue
                fns = self.fn_refs(kids[1])
                if fns:
                    loc = c.location
                    self.add_assign(assigns, field, fns, None, self.rel(loc.file) or frel, loc.line)
            elif k == K.VAR_DECL:
                self.var_init(c, assigns)


def scan(ci, tu, main: str, rel: str, directory: str, src: str) -> dict:
    """Scan one parsed TU. Header functions and tables are scanned once per worker."""
    K = ci.CursorKind
    s = Scanner(ci, directory, src)
    sites, assigns = [], []
    for cur in tu.cursor.get_children():
        k = cur.kind
        if k not in (K.FUNCTION_DECL, K.VAR_DECL):
            continue
        f = cur.location.file
        if f is None:
            continue
        if f.name == main:
            frel = rel
        else:
            frel = s.rel(f)
            if frel is None:
                continue
        if k == K.FUNCTION_DECL:
            if not cur.is_definition():
                continue
            if frel != rel:
                key = ("f", frel, cur.spelling, cur.extent.start.line)
                if key in _seen:
                    continue
                _seen.add(key)
            s.function(cur, frel, sites, assigns)
        else:
            if frel != rel:
                key = ("v", frel, cur.spelling, cur.location.line)
                if key in _seen:
                    continue
                _seen.add(key)
            s.var_init(cur, assigns)
    return {"version": SCAN_VERSION, "sites": sites, "assigns": assigns}
