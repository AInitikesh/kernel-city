# T7 symbol and call extractor (direct calls). Needs T2's build dir and image.
T7_JOBS ?= $(shell nproc)

.PHONY: extract-T7 symbols-T7 check-T7 demo-T7 test-T7

# libclang over every TU (in the T2 image); per-TU results cached, reruns are incremental
extract-T7:
	$(PYTHON) pipeline/T7/extract.py tu --jobs $(T7_JOBS)

# The one command that makes data/symbols.json and data/calls.json
symbols-T7: extract-T7
	$(PYTHON) pipeline/T7/extract.py merge
	$(PYTHON) tools/validate.py data/symbols.json data/calls.json
	$(PYTHON) tools/check_refs.py data/symbols.json data/calls.json

check-T7:
	$(PYTHON) pipeline/T7/extract.py check

demo-T7: symbols-T7 check-T7
	$(PYTHON) pipeline/T7/demo.py

test-T7:
	$(PYTHON) -m pytest -q pipeline/T7
