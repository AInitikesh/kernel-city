"""The LAN server is read-only and serves T17's parts as raw gzip (T19)."""
from __future__ import annotations

import gzip
import http.client
import os
import sys
import threading
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import serve_lan  # noqa: E402


@pytest.fixture()
def server(tmp_path):
    root = tmp_path / "dist"
    (root / "assets" / "sub").mkdir(parents=True)
    (root / "index.html").write_text("<!doctype html><title>KC</title>")
    (root / "assets" / "index-abc.js").write_text("export {}")
    (root / "assets" / "core.json-abc.gz").write_bytes(gzip.compress(b'{"a":1}', mtime=0))
    (root / "assets" / "0001.pack-abc.gz").write_bytes(gzip.compress(b"KCSRC1\n", mtime=0))
    (tmp_path / "secret.txt").write_text("outside")
    os.symlink(tmp_path / "secret.txt", root / "assets" / "link.txt")
    srv = serve_lan.make_server(str(root), "127.0.0.1", 0, quiet=True)
    t = threading.Thread(target=srv.serve_forever, daemon=True)
    t.start()
    yield srv.server_address[1]
    srv.shutdown()
    srv.server_close()


def get(port, path, method="GET", body=None):
    c = http.client.HTTPConnection("127.0.0.1", port, timeout=10)
    c.request(method, path, body=body, headers={"Accept-Encoding": "gzip"})
    r = c.getresponse()
    data = r.read()
    c.close()
    return r.status, {k.lower(): v for k, v in r.getheaders()}, data


def test_index_and_module_types(server):
    st, h, _ = get(server, "/")
    assert st == 200 and h["content-type"].startswith("text/html")
    assert h["cache-control"] == "no-cache"
    st, h, _ = get(server, "/assets/index-abc.js")
    assert st == 200 and h["content-type"].startswith("text/javascript")
    assert "immutable" in h["cache-control"]


@pytest.mark.parametrize("name", ["core.json-abc.gz", "0001.pack-abc.gz"])
def test_parts_are_raw_gzip_without_content_encoding(server, name):
    st, h, data = get(server, "/assets/" + name)
    assert st == 200
    assert data[:2] == b"\x1f\x8b"
    assert "content-encoding" not in h
    assert h["content-type"] == "application/octet-stream"


def test_no_directory_listing(server):
    for path in ("/assets/", "/assets/sub/", "/assets"):
        st, _, data = get(server, path)
        assert st in (301, 404), path
        assert b"Directory listing" not in data


def test_nothing_outside_root(server):
    assert get(server, "/../secret.txt")[0] == 404
    assert get(server, "/%2e%2e/secret.txt")[0] == 404
    assert get(server, "/assets/link.txt")[0] == 404  # symlink out of the root


@pytest.mark.parametrize("method", ["POST", "PUT", "DELETE", "PATCH"])
def test_write_methods_refused(server, method):
    st, h, _ = get(server, "/upload.txt", method=method, body=b"x")
    assert st == 405 and h["allow"] == "GET, HEAD"


def test_text_is_gzipped_only_when_accepted(server):
    st, h, data = get(server, "/assets/index-abc.js")
    assert st == 200 and h["content-encoding"] == "gzip" and gzip.decompress(data) == b"export {}"
    c = http.client.HTTPConnection("127.0.0.1", server, timeout=10)
    c.request("GET", "/assets/index-abc.js")  # no Accept-Encoding
    r = c.getresponse()
    assert r.read() == b"export {}" and r.getheader("Content-Encoding") is None
    c.close()


def test_head_has_no_body(server):
    st, _, data = get(server, "/", method="HEAD")
    assert st == 200 and data == b""


def test_lan_ipv4_skips_loopback_and_bridges():
    for iface, ip in serve_lan.lan_ipv4():
        assert not ip.startswith("127.")
        assert not iface.startswith(serve_lan.SKIP_IFACE_PREFIXES)


def test_missing_build_is_a_clear_error(tmp_path, capsys):
    assert serve_lan.main(["--root", str(tmp_path), "--port", "0"]) == 2
    assert "build-T19" in capsys.readouterr().err
