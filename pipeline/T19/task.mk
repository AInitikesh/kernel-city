# T19 publish: static build and a read-only server on the local network. Included by the root Makefile.
#   make build-T19      vite build of the app into web/dist, with T17's source packs (needs data/pkg)
#   make serve-lan      serve web/dist on 0.0.0.0:$(LAN_PORT), print the LAN URLs; Ctrl+C stops it
#   make serve-lan-bg   the same in the background (PID and log under .serve-lan/)
#   make stop-lan       stop the background server
#   make lan-firewall   report ufw/firewalld state for $(LAN_PORT) (changes nothing)
#   make release-T19    build, serve-lan-bg, T18's e2e checks + T19's LAN checks at the LAN IP, stop
#   make demo-T19       build, then serve-lan
#   make test-T19       pytest pipeline/T19
#   make deploy-pages   push web/dist to the gh-pages branch (PAGES_REMOTE, default the origin remote)
#                       DRY_RUN=1 builds the branch in .pages-deploy/ without pushing
# The default port is 8090 because 8080 is held by another local process on the
# reference machine; any free port works: make serve-lan LAN_PORT=8123
LAN_PORT ?= 8090
LAN_HOST ?= 0.0.0.0
LAN_DIR := .serve-lan
LAN_PY := $(PYTHON) pipeline/T19/serve_lan.py --root web/dist --host $(LAN_HOST) --port $(LAN_PORT)

.PHONY: build-T19 serve-lan serve-lan-bg stop-lan lan-firewall release-T19 demo-T19 test-T19 deploy-pages

build-T19:
	@test -f data/pkg/core.json.gz || { echo "build-T19: data/pkg missing; run make package-src-T17 (see README). Building on the fixture pack."; }
	@test -d data/pkg/src || test ! -f data/pkg/core.json.gz || echo "build-T19: data/pkg/src missing: the source pane will only have the fixture files (make package-src-T17)"
	cd web && npx vite build
	@echo "web/dist: $$(du -sh web/dist | cut -f1), $$(find web/dist -type f | wc -l) files"

serve-lan:
	@$(LAN_PY)

serve-lan-bg:
	@mkdir -p $(LAN_DIR)
	@if [ -f $(LAN_DIR)/serve.pid ] && kill -0 $$(cat $(LAN_DIR)/serve.pid) 2>/dev/null; then \
		echo "already running (pid $$(cat $(LAN_DIR)/serve.pid)); make stop-lan first"; exit 1; fi
	@test -f web/dist/index.html || { echo "web/dist missing: make build-T19"; exit 2; }
	@nohup $(LAN_PY) > $(LAN_DIR)/serve.log 2>&1 & echo $$! > $(LAN_DIR)/serve.pid
	@sleep 1
	@if kill -0 $$(cat $(LAN_DIR)/serve.pid) 2>/dev/null; then \
		echo "serving in the background, pid $$(cat $(LAN_DIR)/serve.pid), log $(LAN_DIR)/serve.log"; \
		$(PYTHON) pipeline/T19/serve_lan.py --print-urls --port $(LAN_PORT); \
	else cat $(LAN_DIR)/serve.log; rm -f $(LAN_DIR)/serve.pid; exit 1; fi

stop-lan:
	@if [ -f $(LAN_DIR)/serve.pid ]; then kill $$(cat $(LAN_DIR)/serve.pid) 2>/dev/null && echo "stopped pid $$(cat $(LAN_DIR)/serve.pid)" || echo "not running"; rm -f $(LAN_DIR)/serve.pid; \
	else echo "no $(LAN_DIR)/serve.pid: nothing to stop"; fi

lan-firewall:
	@$(PYTHON) pipeline/T19/serve_lan.py --check-firewall --port $(LAN_PORT)

# The release check runs at the first LAN address, not localhost. Plain http to a
# LAN address is not a secure context, so T18's "blob verified" check cannot pass
# there (no crypto.subtle; the pane says "unverified"). That one failure is
# allowed; any other T18 or T19 failure fails the target. RELEASE_URL overrides.
release-T19: build-T19
	@$(MAKE) --no-print-directory serve-lan-bg
	@url=$${RELEASE_URL:-$$($(PYTHON) pipeline/T19/serve_lan.py --print-urls --port $(LAN_PORT) | head -1)}; \
	test -n "$$url" || url=http://127.0.0.1:$(LAN_PORT)/; echo "release check at $$url"; \
	$(PYTHON) pipeline/T18/e2e.py --url $$url | tee $(LAN_DIR)/e2e.log; \
	$(PYTHON) pipeline/T19/lan_check.py --url $$url; l=$$?; \
	$(MAKE) --no-print-directory stop-lan; \
	other=$$(grep '^FAIL' $(LAN_DIR)/e2e.log | grep -v 'blob verified'); \
	grep -q 'checks passed' $(LAN_DIR)/e2e.log || other="e2e did not finish"; \
	echo "T18 e2e: $$(grep 'checks passed' $(LAN_DIR)/e2e.log)$${other:+; unexpected: $$other}"; \
	echo "T19 LAN checks exit $$l"; test $$l -eq 0 && test -z "$$other"

demo-T19: build-T19
	@$(MAKE) --no-print-directory serve-lan

test-T19:
	$(PYTHON) -m pytest -q pipeline/T19

# GitHub Pages: deploys the current web/dist (run make build-T19 first). It does not
# build, so a deploy pushes exactly what you tested on the LAN server.
deploy-pages:
	@PAGES_REMOTE=$(PAGES_REMOTE) DRY_RUN=$(DRY_RUN) pipeline/T19/deploy_pages.sh
