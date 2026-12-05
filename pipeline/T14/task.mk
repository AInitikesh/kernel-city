# T14 context and locks overlay. Included by the root Makefile.
# Needs T7's data/symbols.json + data/calls.json and the source tree at the pin.
T14_SRC ?= /home/nbhad/claude/kernel-build/src-28a2330
T14_PORT ?= 5184

.PHONY: context-T14 test-T14 demo-T14 demo-T14-web

# The one command: full data/context.json (local, gitignored) and the
# fixture-slice subset data/overlay/context.json (committed, CI-clean).
context-T14:
	$(PYTHON) pipeline/T14/context_scan.py build --src $(T14_SRC) \
	  --symbols data/symbols.json --calls data/calls.json \
	  --out data/context.json --subset-out data/overlay/context.json --pretty-subset
	$(PYTHON) tools/validate.py data/context.json data/overlay/context.json
	$(PYTHON) tools/check_refs.py data/context.json data/overlay/context.json

test-T14:
	$(PYTHON) -m pytest -q pipeline/T14
	@if [ -d web/node_modules ]; then cd web && npx tsc --noEmit && npx vitest run src/T14; fi

# Rebuild if the inputs are present, then summarise; serve the app with the overlay on.
demo-T14:
	@if [ -f data/symbols.json ] && [ -f data/calls.json ] && [ -d $(T14_SRC) ]; then $(MAKE) --no-print-directory context-T14; \
	else echo "data/symbols.json or $(T14_SRC) missing: showing the committed subset only"; fi
	@if [ -f data/context.json ]; then $(PYTHON) pipeline/T14/demo.py data/context.json; fi
	$(PYTHON) pipeline/T14/demo.py data/overlay/context.json

demo-T14-web:
	@test -d web/node_modules || (cd web && npm ci)
	@echo "App, context on: http://localhost:$(T14_PORT)/#view=city&file=mm/filemap.c&overlays=context   (X toggles)"
	cd web && npx vite --port $(T14_PORT) --strictPort
