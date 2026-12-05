# T1 tree extractor. KERNEL_REPO comes from the root Makefile (override on the
# command line: make demo-T1 KERNEL_REPO=/path/to/linux).
T1_OUT ?= data/tree.json

.PHONY: data-T1 demo-T1 test-T1

# Regenerate data/tree.json from the pinned commit (fetches missing blobs once).
data-T1:
	$(PYTHON) pipeline/T1/extract_tree.py --repo $(KERNEL_REPO) --out $(T1_OUT)
	$(PYTHON) tools/validate.py $(T1_OUT)
	$(PYTHON) tools/check_refs.py

# Build data/tree.json if it is missing, then print a summary of it.
demo-T1:
	@if [ ! -f $(T1_OUT) ]; then $(MAKE) --no-print-directory data-T1; fi
	$(PYTHON) tools/validate.py $(T1_OUT)
	$(PYTHON) pipeline/T1/demo.py $(T1_OUT)

test-T1:
	$(PYTHON) -m pytest -q pipeline/T1
