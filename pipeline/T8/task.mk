# T8 indirect call resolver. Needs T2's build dir and image, and T7's data/symbols.json + data/calls.json.
T8_JOBS ?= $(shell nproc)

.PHONY: scan-T8 indirect-T8 demo-T8 test-T8

# T7's libclang pass with T8's scan on (in the T2 image); per-TU results cached in $KC_BUILD_ROOT/t8-cache
scan-T8:
	$(PYTHON) pipeline/T8/indirect.py tu --jobs $(T8_JOBS)

# The one command that adds indirect edges to data/calls.json (idempotent)
indirect-T8: scan-T8
	$(PYTHON) pipeline/T8/indirect.py merge
	$(PYTHON) tools/validate.py data/calls.json
	$(PYTHON) tools/check_refs.py data/calls.json

demo-T8: indirect-T8
	$(PYTHON) pipeline/T8/demo.py

test-T8:
	$(PYTHON) -m pytest -q pipeline/T8
