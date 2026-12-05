# T10 roads. Included by the root Makefile.
T10_PORT ?= 5180
# Where test-T10 writes the SYNTHETIC stress case it schema-checks (never data/).
T10_SYNTH_CALLS ?= $(or $(TMPDIR),/tmp)/T10-synthetic-calls.json
T10_SYNTH_LAYOUT ?= $(or $(TMPDIR),/tmp)/T10-synthetic-layout.json

.PHONY: demo-T10 test-T10

test-T10:
	cd web && npx tsc --noEmit && npx vitest run src/T10
	cd web && npx vite-node src/T10/dumpSynthetic.ts $(T10_SYNTH_CALLS) $(T10_SYNTH_LAYOUT)
	$(PYTHON) tools/validate.py $(T10_SYNTH_CALLS) $(T10_SYNTH_LAYOUT)

# Serves the full app (T5 shell + T4 city) with roads on, plus T10's standalone page.
demo-T10:
	@test -d web/node_modules || (cd web && npm ci)
	@echo "App, roads on:    http://localhost:$(T10_PORT)/#view=city&sym=fs/read_write.c:vfs_read&overlays=roads   (] expand, [ collapse, R toggle)"
	@echo "Standalone:       http://localhost:$(T10_PORT)/src/T10/demo.html"
	@echo "Bundling stress:  http://localhost:$(T10_PORT)/src/T10/demo.html?synthetic=1   (SYNTHETIC, not kernel data)"
	cd web && npx vite --port $(T10_PORT) --strictPort
