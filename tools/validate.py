#!/usr/bin/env python3
"""Validate Kernel City JSON documents against contracts/*.schema.json.

    python3 tools/validate.py                 # fixtures/samples/*.json and data/**/*.json
    python3 tools/validate.py a.json b.json   # specific files

Each document names its contract in its top-level "contract" field
(tree | symbols | calls | layout | overlay | initcalls | drivers). The document's schema_version
major must equal the schema's major. Exit status is 1 if anything fails.
"""
from __future__ import annotations

import json
import sys
from functools import lru_cache
from pathlib import Path

from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parents[1]
CONTRACTS = ROOT / "contracts"
CONTRACT_NAMES = ("tree", "symbols", "calls", "layout", "overlay", "initcalls", "drivers")


@lru_cache(maxsize=None)
def validator(contract: str) -> Draft202012Validator:
    schema = json.loads((CONTRACTS / f"{contract}.schema.json").read_text())
    Draft202012Validator.check_schema(schema)
    return Draft202012Validator(schema)


def validate_doc(doc: object) -> list[str]:
    """Return a list of error strings (empty if valid)."""
    if not isinstance(doc, dict) or doc.get("contract") not in CONTRACT_NAMES:
        return [f"top-level 'contract' must be one of {CONTRACT_NAMES}"]
    v = validator(doc["contract"])
    errors = []
    for e in sorted(v.iter_errors(doc), key=lambda e: list(e.absolute_path)):
        where = "/".join(str(p) for p in e.absolute_path) or "(root)"
        errors.append(f"{where}: {e.message[:300]}")
    return errors


def validate_file(path: Path) -> list[str]:
    try:
        doc = json.loads(path.read_text())
    except (OSError, json.JSONDecodeError) as exc:
        return [f"cannot read: {exc}"]
    return validate_doc(doc)


def default_targets() -> list[Path]:
    targets = sorted((ROOT / "fixtures" / "samples").glob("*.json"))
    data = ROOT / "data"
    if data.is_dir():
        targets += sorted(p for p in data.rglob("*.json") if p.is_file())
    return targets


def main(argv: list[str]) -> int:
    for name in CONTRACT_NAMES:
        validator(name)  # fails loudly if a schema itself is invalid
    targets = [Path(a) for a in argv] or default_targets()
    failed = 0
    for path in targets:
        errors = validate_file(path)
        rel = path.resolve().relative_to(ROOT) if path.resolve().is_relative_to(ROOT) else path
        if errors:
            failed += 1
            print(f"FAIL {rel}")
            for err in errors[:20]:
                print(f"     {err}")
            if len(errors) > 20:
                print(f"     ... {len(errors) - 20} more")
        else:
            print(f"ok   {rel}")
    print(f"{len(targets) - failed}/{len(targets)} valid")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
