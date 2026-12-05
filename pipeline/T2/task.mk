# T2 build harness. Real build: make build-T2 (needs docker or podman, ~40 GB free).
# KERNEL_REPO defaults to ~/src/linux-kc in the root Makefile; T2 uses the shared clone.
T2_REPO ?= /home/nbhad/claude/kernel-src-28a2330
T2_ARCH ?= arm64
T2_CONFIG ?= defconfig
T2_ARGS = --repo $(T2_REPO) --arch $(T2_ARCH) --config $(T2_CONFIG)

.PHONY: build-T2 overlay-T2 test-T2 demo-T2

# src + image + build + emit + overlay, one command
build-T2:
	$(PYTHON) pipeline/T2/harness.py all $(T2_ARGS)

# regenerate the overlay from data/build/<arch>-<config>/files.tsv (no build needed)
overlay-T2:
	$(PYTHON) pipeline/T2/harness.py overlay $(T2_ARGS)
	$(PYTHON) tools/validate.py data/overlay/config-$(T2_ARCH)-$(T2_CONFIG).json
	$(PYTHON) tools/check_refs.py data/overlay/config-$(T2_ARCH)-$(T2_CONFIG).json

test-T2:
	$(PYTHON) -m pytest -q pipeline/T2

demo-T2: overlay-T2
	$(PYTHON) pipeline/T2/demo.py --arch $(T2_ARCH) --config $(T2_CONFIG)
