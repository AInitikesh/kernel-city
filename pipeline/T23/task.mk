# T23 assembly entry path (arm64). Needs T2's build dir and image, and data/symbols.json +
# data/calls.json from T7 and T8 (run after indirect-T8; the merge is idempotent).
.PHONY: extract-T23 asm-T23 check-T23 sample-T23 demo-T23 test-T23

# llvm-nm / llvm-objdump / llvm-symbolizer over vmlinux (in the T2 image) -> $KC_BUILD_ROOT/t23-cache
extract-T23:
	$(PYTHON) pipeline/T23/extract.py extract

# The one command that adds the asm symbols and objdump edges to data/symbols.json and data/calls.json
asm-T23: extract-T23
	$(PYTHON) pipeline/T23/extract.py merge
	$(PYTHON) tools/validate.py data/symbols.json data/calls.json
	$(PYTHON) tools/check_refs.py data/symbols.json data/calls.json

# boot paths (_text -> start_kernel, secondary_entry -> secondary_start_kernel), System.map, spelling
check-T23:
	$(PYTHON) pipeline/T23/extract.py check

# regenerate the committed fixture-sized sample from data/ (after asm-T23)
sample-T23:
	$(PYTHON) pipeline/T23/extract.py sample
	$(PYTHON) tools/validate.py pipeline/T23/fixtures/asm.symbols.sample.json pipeline/T23/fixtures/asm.calls.sample.json

demo-T23: asm-T23 check-T23

test-T23:
	$(PYTHON) -m pytest -q pipeline/T23
