"""check_refs: tag layouts are checked against their tag's tree (T18)."""
import importlib.util
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("check_refs", ROOT / "tools/check_refs.py")
check_refs = importlib.util.module_from_spec(spec)
spec.loader.exec_module(check_refs)


def _layout(tag, paths):
    return {"contract": "layout", "tag": tag, "districts": [],
            "buildings": [{"path": p} for p in paths]}


def test_tag_layout_uses_tag_tree(tmp_path, monkeypatch):
    (tmp_path / "tree").mkdir()
    (tmp_path / "tree" / "v7.3.json").write_text(json.dumps(
        {"files": [{"path": "mm/old.c"}], "dirs": [{"path": "mm"}]}))
    monkeypatch.setattr(check_refs, "DATA", tmp_path)
    check_refs.tag_paths.cache_clear()
    assert check_refs.check_doc(_layout("v7.3", ["mm/old.c"]), "auto") == []
    errs = check_refs.check_doc(_layout("v7.3", ["mm/new.c"]), "auto")
    assert errs and "mm/new.c" in errs[0]


def test_tag_layout_without_tag_tree_fails(tmp_path, monkeypatch):
    monkeypatch.setattr(check_refs, "DATA", tmp_path)
    check_refs.tag_paths.cache_clear()
    errs = check_refs.check_doc(_layout("v7.2", ["mm/old.c"]), "auto")
    assert len(errs) == 1 and "no tag tree" in errs[0]
