# T25 Wave 5 integration wiring. Included by the root Makefile.
#   make pairs-T25     stream T20's full boot capture once: every observed caller->callee pair
#                      -> $(KC_BUILD_ROOT)/traces/boot-qemu-virt/observed-pairs.json (about 3 min)
#   make confirm-T25   mark the indirect edges of data/calls.json that the captured boot trace
#                      observed as confirmed (confirmed_by trace:boot-qemu-virt); part of data-T18
#   make test-T25      unit tests (no data needed) + the T25 vitest files
#   make demo-T25      confirm-T25 summary, then the T18 end-to-end checks on the real pack
.PHONY: pairs-T25 confirm-T25 check-T25 test-T25 demo-T25

pairs-T25:
	$(PYTHON) pipeline/T25/confirm_edges.py pairs

confirm-T25:
	@test -f $(or $(KC_BUILD_ROOT),/home/nbhad/claude/kernel-build)/traces/boot-qemu-virt/observed-pairs.json \
		|| $(MAKE) --no-print-directory pairs-T25 || echo "[T25] no full capture; using analysis.json and data/trace-*.json"
	$(PYTHON) pipeline/T25/confirm_edges.py apply

check-T25:
	$(PYTHON) pipeline/T25/confirm_edges.py check

test-T25:
	$(PYTHON) -m pytest -q pipeline/T25
	cd web && npx tsc --noEmit && npx vitest run src/T25

demo-T25: check-T25 e2e-T18
