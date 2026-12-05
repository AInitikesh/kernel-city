# T13 trace import and replay. Included by the root Makefile.
#   make trace-T13   parse the SYNTHETIC sample into data/overlay/ (needs T7's data/symbols.json)
#   make test-T13    parser tests, overlay checks, tsc and vitest for web/src/T13
#   make demo-T13    test-T13, then the app with the Trace overlay on
# Parse a real capture:
#   trace-cmd record -p function_graph -g vfs_read -- cat somefile
#   trace-cmd report > read.report.txt
#   python3 pipeline/T13/parse_trace.py read.report.txt --captured --calls data/calls.json
T13_PORT ?= 5183
T13_SAMPLE := pipeline/T13/samples/synthetic-ext4-read.report.txt
T13_OUT := data/overlay/trace-synthetic-ext4-read.json
T13_CALLS := $(if $(wildcard data/calls.json),--calls data/calls.json,)

.PHONY: trace-T13 test-T13 demo-T13

trace-T13:
	@test -f data/symbols.json || (echo "data/symbols.json missing: run make symbols-T7 (or copy it in)"; exit 1)
	$(PYTHON) pipeline/T13/parse_trace.py $(T13_SAMPLE) --synthetic --symbols data/symbols.json $(T13_CALLS) --out $(T13_OUT)
	$(PYTHON) tools/validate.py $(T13_OUT)
	$(PYTHON) tools/check_refs.py $(T13_OUT)

test-T13:
	$(PYTHON) -m pytest -q pipeline/T13
	$(PYTHON) tools/validate.py $(T13_OUT)
	$(PYTHON) tools/check_refs.py $(T13_OUT)
	@test -d web/node_modules || (cd web && npm ci)
	cd web && npx tsc --noEmit && npx vitest run src/T13

demo-T13: test-T13
	@echo "Trace replay: http://localhost:$(T13_PORT)/#view=city&sym=fs/read_write.c:ksys_read&overlays=trace"
	@echo "  . / , step   P play/pause   > / < next/previous file   T toggles the overlay   (SYNTHETIC trace, red banner)"
	cd web && npx vite --port $(T13_PORT) --strictPort
