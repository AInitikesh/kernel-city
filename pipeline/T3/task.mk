# T3 history extractor. KERNEL_REPO comes from the root Makefile.
T3_FROM ?= v7.0

.PHONY: history-T3 churn-T3 demo-T3 test-T3

# One-time: extend the T0 fetch with commits+trees (no blobs) back to T3_FROM.
history-T3:
	pipeline/T3/fetch_history.sh $(KERNEL_REPO) $(T3_FROM)

# The one command that makes data/churn.json (refuses if history is incomplete).
churn-T3:
	$(PYTHON) pipeline/T3/extract_churn.py --repo $(KERNEL_REPO) --from $(T3_FROM) --out data/churn.json
	$(PYTHON) tools/validate.py data/churn.json

demo-T3: churn-T3
	$(PYTHON) pipeline/T3/demo.py data/churn.json

test-T3:
	$(PYTHON) -m pytest -q pipeline/T3
