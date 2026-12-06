# T21 exact initcall model. Needs T2's build dir and image, and T7's data/symbols.json.
#   make initcalls-T21   the one command: LLVM dumps of vmlinux (T2 image) + build data/initcalls.json + validate + check_refs
#   make demo-T21        initcalls-T21, then the System.map check and a summary
#   make compare-T21     compare with T20's real initcall_debug boot log (T21_LOG), when it exists
#   make sample-T21      regenerate fixtures/samples/initcalls.sample.json from data/initcalls.json
#   make test-T21        pytest pipeline/T21 + tsc + vitest src/T21
T21_LOG ?= /home/nbhad/claude/kernel-build/traces/initcall_debug.log
T21_MAP ?= /home/nbhad/claude/kernel-build/arm64-defconfig/System.map

.PHONY: initcalls-T21 demo-T21 compare-T21 sample-T21 test-T21

initcalls-T21:
	$(PYTHON) pipeline/T21/extract.py all --strict
	$(PYTHON) tools/validate.py data/initcalls.json
	$(PYTHON) tools/check_refs.py data/initcalls.json

demo-T21: initcalls-T21
	$(PYTHON) pipeline/T21/demo.py --map $(T21_MAP)
	$(PYTHON) pipeline/T21/compare_log.py --log $(T21_LOG)

compare-T21:
	$(PYTHON) pipeline/T21/compare_log.py --log $(T21_LOG) --json /home/nbhad/claude/kernel-build/t21-cache/arm64-defconfig/compare.json

sample-T21:
	$(PYTHON) pipeline/T21/extract.py sample
	$(PYTHON) tools/validate.py fixtures/samples/initcalls.sample.json
	$(PYTHON) tools/check_refs.py fixtures/samples/initcalls.sample.json

test-T21:
	$(PYTHON) -m pytest -q pipeline/T21
	@if [ -d web/node_modules ]; then cd web && npx tsc --noEmit && npx vitest run src/T21; fi
