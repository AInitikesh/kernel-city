# T15 history slider. Included by the root Makefile.
T15_PORT ?= 5185
# Tree the SYNTHETIC tag layouts are derived from (falls back to the fixture slice).
T15_TREE ?= $(if $(wildcard data/tree.json),data/tree.json,fixtures/samples/tree.sample.json)
T15_SYNTH_DIR ?= web/src/T15/generated
T15_TAGS ?= 3

.PHONY: demo-T15 test-T15 synth-T15

# SYNTHETIC tag layouts (invented history, T6's engine) for the demo. Never in data/.
synth-T15:
	$(PYTHON) pipeline/T15/synth_tags.py --tree $(T15_TREE) --out-dir $(T15_SYNTH_DIR) --tags $(T15_TAGS)
	$(PYTHON) tools/validate.py $(T15_SYNTH_DIR)/pin.json $(T15_SYNTH_DIR)/SYNTHETIC-1.json

test-T15:
	$(PYTHON) -m pytest -q pipeline/T15
	cd web && npx tsc --noEmit && npx vitest run src/T15

demo-T15:
	@test -d web/node_modules || (cd web && npm ci)
	@test -f $(T15_SYNTH_DIR)/pin.json || $(MAKE) --no-print-directory synth-T15
	@echo "App, history on:   http://localhost:$(T15_PORT)/#view=city&overlays=history   (, . step  Shift+Y play  Y toggle)"
	@echo "Standalone:        http://localhost:$(T15_PORT)/src/T15/demo.html          (real data/layout.json + data/churn.json)"
	@echo "SYNTHETIC tags:    http://localhost:$(T15_PORT)/src/T15/demo.html?src=synthetic   (invented history, not kernel data)"
	@echo "Benchmark:         http://localhost:$(T15_PORT)/src/T15/demo.html?bench=1   (&writer=api to compare)"
	cd web && npx vite --port $(T15_PORT) --strictPort
