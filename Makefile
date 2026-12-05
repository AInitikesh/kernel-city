# Kernel City — root Makefile (owned by T0).
# Tasks add their own targets in pipeline/<ID>/task.mk or web/src/<ID>/task.mk.

PYTHON ?= python3
KERNEL_REPO ?= $(HOME)/src/linux-kc
PINNED_COMMIT := 28a23309c8e40d651faf4cc3cc9b71458a11b987

.PHONY: help ci validate check-refs test test-py test-web fixtures kernel demo-T0

help:
	@echo "make ci          validate + check-refs + test (what CI runs)"
	@echo "make validate    schema-check fixtures/samples and data/"
	@echo "make check-refs  every path/symbol referenced exists (DoD 3)"
	@echo "make test        pytest (tests/, pipeline/) and web tests if installed"
	@echo "make kernel      fetch the pinned kernel into KERNEL_REPO=$(KERNEL_REPO)"
	@echo "make fixtures    regenerate fixtures/ from KERNEL_REPO"
	@echo "make demo-<ID>   run a task's demo (demo-T0 is defined here)"

ci: validate check-refs test

validate:
	$(PYTHON) tools/validate.py

check-refs:
	$(PYTHON) tools/check_refs.py

test: test-py test-web

test-py:
	$(PYTHON) -m pytest -q tests pipeline

test-web:
	@if [ -d web/node_modules ]; then cd web && npm test --silent; \
	else echo "web/node_modules missing: skipping web tests (run: cd web && npm ci)"; fi

kernel:
	pipeline/T0/fetch_kernel.sh $(KERNEL_REPO)

fixtures:
	$(PYTHON) pipeline/T0/cut_fixtures.py --repo $(KERNEL_REPO)
	$(PYTHON) tools/validate.py
	$(PYTHON) tools/check_refs.py

demo-T0:
	$(PYTHON) pipeline/T0/demo.py

-include $(wildcard pipeline/*/task.mk) $(wildcard web/src/*/task.mk)
