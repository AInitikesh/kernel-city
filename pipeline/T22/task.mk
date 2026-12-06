# T22 driver model layer. Included by the root Makefile.
# Needs T2's build dir and image, T7's data/symbols.json + data/calls.json (after T8),
# and data/build/<arch>-<config>/files.tsv. Run after indirect-T8: T8's merge drops
# every indirect edge, including T22's driver-model edges.
T22_JOBS ?= $(shell expr $$(nproc) - 2)
T22_PORT ?= 5222
T22_FLAGS ?=

.PHONY: scan-T22 drivers-T22 dt-T22 demo-T22 demo-web-T22 test-T22 sample-T22

# libclang driver scan of the TUs that mention a driver structure (cached in $KC_BUILD_ROOT/t22-cache)
scan-T22:
	$(PYTHON) pipeline/T22/drivers.py scan --jobs $(T22_JOBS)

# The one command: scan (cached) + merge -> data/drivers.json and driver-model edges in data/calls.json,
# then device trees (QEMU virt from T20 if present, plus the RPi 4 DTS compiled with the in-tree dtc)
drivers-T22: scan-T22
	$(PYTHON) pipeline/T22/drivers.py merge $(T22_FLAGS)
	$(PYTHON) pipeline/T22/drivers.py dt
	$(PYTHON) tools/validate.py data/drivers.json data/calls.json
	$(PYTHON) tools/check_refs.py data/drivers.json data/calls.json

dt-T22:
	$(PYTHON) pipeline/T22/drivers.py dt
	$(PYTHON) tools/validate.py data/drivers.json

# fixtures/samples/drivers.sample.json: an excerpt of data/drivers.json
sample-T22:
	$(PYTHON) pipeline/T22/sample.py
	$(PYTHON) tools/validate.py fixtures/samples/drivers.sample.json
	$(PYTHON) tools/check_refs.py fixtures/samples/drivers.sample.json

demo-T22:
	@test -f data/drivers.json || $(MAKE) drivers-T22
	$(PYTHON) pipeline/T22/demo.py

# The app with the Drivers pane open on virtio-mmio (needs make package-T17 for real data)
demo-web-T22:
	@test -d web/node_modules || (cd web && npm ci)
	@echo "Drivers pane: http://localhost:$(T22_PORT)/#view=city&file=drivers/virtio/virtio_mmio.c&pane=drivers"
	@echo "Overview:     http://localhost:$(T22_PORT)/#view=city&pane=drivers   (V toggles the pane, Shift+V: probe in the call graph)"
	cd web && npx vite --port $(T22_PORT) --strictPort

test-T22:
	$(PYTHON) -m pytest -q pipeline/T22
	cd web && npx tsc --noEmit && npx vitest run src/T22
