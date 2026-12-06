# T20 real boot trace under QEMU. Included by the root Makefile.
#   make boot-trace-T20   image, Image (defconfig + trace.config), initramfs, dtb, boot, convert, parse
#   make parse-T20        only re-run convert + parse on the last capture
#   make test-T20         unit tests (no QEMU, no kernel) + checks on the committed cut
#   make demo-T20         test-T20, then a summary of the capture and import
# Needs: docker or podman, T2's source tree and image (make build-T2), data/symbols.json and data/calls.json.
# Outputs outside the repo: $(KC_BUILD_ROOT)/arm64-defconfig-trace, t20/, qemu-virt/, traces/.
T20_ARGS ?=
T20_CUT := data/overlay/trace-boot-qemu-virt-cut.json
T20_FULL := data/trace-boot-qemu-virt.json

.PHONY: boot-trace-T20 parse-T20 test-T20 demo-T20

boot-trace-T20:
	@test -f data/symbols.json || (echo "data/symbols.json missing: make symbols-T7 (or copy it in)"; exit 1)
	$(PYTHON) pipeline/T20/boottrace.py all $(T20_ARGS)
	$(PYTHON) tools/validate.py $(T20_FULL) $(T20_CUT)
	$(PYTHON) tools/check_refs.py $(T20_FULL) $(T20_CUT)

parse-T20:
	$(PYTHON) pipeline/T20/boottrace.py convert $(T20_ARGS)
	$(PYTHON) pipeline/T20/boottrace.py parse $(T20_ARGS)
	$(PYTHON) tools/validate.py $(T20_FULL) $(T20_CUT)
	$(PYTHON) tools/check_refs.py $(T20_FULL) $(T20_CUT)

test-T20:
	$(PYTHON) -m pytest -q pipeline/T20
	$(PYTHON) tools/validate.py $(T20_CUT)
	$(PYTHON) tools/check_refs.py $(T20_CUT)

demo-T20: test-T20
	$(PYTHON) pipeline/T20/demo.py
