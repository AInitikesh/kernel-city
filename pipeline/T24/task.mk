# T24 guided walkthroughs. Included by the root Makefile.
#   make check-T24   every tour's anchors, facts, code spans and numbers against the data
#                    (fixture tours against fixtures/ always; every tour against data/ when present)
#   make test-T24    pytest pipeline/T24 + tsc + vitest src/T24 (+ the T18 key-map test)
#   make walk-T24    serve the app (vite on T24_PORT) and run every tour end to end in Chromium,
#                    phone and desktop, both themes (pipeline/T24/walk_tours.py)
#   make shots-T24   walk-T24 and save the tour screenshots to docs/design/screenshots/
#   make demo-T24    check-T24, then serve the app with the Tours panel open on the boot tour
T24_PORT ?= 5324

.PHONY: check-T24 test-T24 walk-T24 shots-T24 demo-T24

check-T24:
	$(PYTHON) pipeline/T24/check_tours.py

test-T24:
	$(PYTHON) -m pytest -q pipeline/T24
	cd web && npx tsc --noEmit && npx vitest run src/T24 src/T18/shell.dom.test.ts

define T24_SERVE
	@cd web && (./node_modules/.bin/vite --port $(T24_PORT) --strictPort --host 127.0.0.1 > /dev/null 2>&1 & echo $$! > ../.t24-vite.pid)
	@sleep 4
endef

walk-T24:
	$(T24_SERVE)
	@$(PYTHON) pipeline/T24/walk_tours.py --url http://127.0.0.1:$(T24_PORT)/ ; s=$$?; kill `cat .t24-vite.pid` 2>/dev/null; rm -f .t24-vite.pid; exit $$s

shots-T24:
	$(T24_SERVE)
	@$(PYTHON) pipeline/T24/walk_tours.py --url http://127.0.0.1:$(T24_PORT)/ --shots docs/design/screenshots ; s=$$?; kill `cat .t24-vite.pid` 2>/dev/null; rm -f .t24-vite.pid; exit $$s

demo-T24: check-T24
	@echo "Kernel City with guided tours: http://127.0.0.1:$(T24_PORT)/#tour=boot-arm64&step=1  (press G for the Tours panel)"
	cd web && npx vite --port $(T24_PORT) --strictPort --host 127.0.0.1
