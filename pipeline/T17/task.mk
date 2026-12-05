# T17 data packaging. Included by the root Makefile.
#   make package-T17       data/*.json -> data/pkg/ (about 25 s), then verify it decodes exactly
#   make package-src-T17   also pack every source file at the pin (needs the kernel clone, about 45 s, 270 MB)
#   make pack-fixtures-T17 regenerate the committed fixture pack web/src/T17/fixture-pkg/
#   make demo-T17          package if needed, measure the first view, serve the app on the pack
T17_REPO ?= /home/nbhad/claude/kernel-src-28a2330
T17_PORT ?= 5187
T17_FIXTURE_PKG := web/src/T17/fixture-pkg
T17_FIXTURE_TARGET := 12000

.PHONY: package-T17 package-src-T17 verify-T17 pack-fixtures-T17 test-T17 demo-T17 measure-T17

package-T17:
	$(PYTHON) pipeline/T17/package.py --data data --out data/pkg
	$(PYTHON) pipeline/T17/package.py --data data --out data/pkg --verify

package-src-T17:
	$(PYTHON) pipeline/T17/package.py --data data --out data/pkg --src --repo $(T17_REPO)
	$(PYTHON) pipeline/T17/package.py --data data --out data/pkg --verify

verify-T17:
	$(PYTHON) pipeline/T17/package.py --data data --out data/pkg --verify

pack-fixtures-T17:
	$(PYTHON) pipeline/T17/package.py --fixtures --out $(T17_FIXTURE_PKG) --target $(T17_FIXTURE_TARGET)
	$(PYTHON) pipeline/T17/package.py --fixtures --out $(T17_FIXTURE_PKG) --target $(T17_FIXTURE_TARGET) --verify

test-T17:
	$(PYTHON) -m pytest -q pipeline/T17
	cd web && npx tsc --noEmit && npx vitest run src/T17

# Builds the T17 demo page (the app shell on the packed data) and measures what
# a browser fetches before the city is drawn.
measure-T17:
	@test -f data/pkg/core.json.gz || $(MAKE) --no-print-directory package-T17
	cd web && npx vite build --config src/T17/vite.demo.config.ts
	$(PYTHON) pipeline/T17/measure.py web/dist/T17

demo-T17: measure-T17
	@echo "Kernel City on the packed data: http://localhost:$(T17_PORT)/src/T17/demo.html"
	cd web && npx vite --port $(T17_PORT) --strictPort
