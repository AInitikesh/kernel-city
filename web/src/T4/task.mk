# T4 renderer core. Included by the root Makefile.
T4_PORT ?= 5174
# Where test-T4 writes the SYNTHETIC 100k layout it schema-checks (never data/).
T4_SYNTH ?= $(or $(TMPDIR),/tmp)/T4-synthetic-100k.json

.PHONY: demo-T4 test-T4

# Serves the standalone renderer demo. Open the printed URL; links on the page
# switch between the fixture layout and the SYNTHETIC 100k benchmark.
demo-T4:
	@test -d web/node_modules || (cd web && npm ci)
	@echo "T4 demo:      http://localhost:$(T4_PORT)/src/T4/demo.html"
	@echo "100k bench:   http://localhost:$(T4_PORT)/src/T4/demo.html?synthetic=100000&bench=1  (SYNTHETIC layout)"
	cd web && npx vite --port $(T4_PORT) --strictPort

test-T4:
	cd web && npx tsc --noEmit && npx vitest run src/T4
	cd web && npx vite-node src/T4/dumpSynthetic.ts $(T4_SYNTH)
	$(PYTHON) tools/validate.py $(T4_SYNTH)
