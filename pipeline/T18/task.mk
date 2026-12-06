# T18 integration and verification. Included by the root Makefile.
#   make data-T18      the data pipeline in order after T2s build (T1, T3, T6, T7, T8, T22, T23, T25, T21, T14, T17)
#   make verify-T18    System.map, call-site lines and git grep spot-checks on data/
#   make build-T18     vite build of the app (web/dist) on data/pkg (or the fixture pack)
#   make e2e-T18       build, serve with vite preview on T18_PORT, run the browser checks
#   make demo-T18      build, then serve the real app at http://127.0.0.1:$(T18_PORT)/
#   make test-T18      the T18 DOM tests (happy-dom) and check_refs tests
T18_PORT ?= 5219
T18_REPO ?= /home/nbhad/claude/kernel-src-28a2330
T18_MAP ?= /home/nbhad/claude/kernel-build/arm64-defconfig/System.map

.PHONY: data-T18 verify-T18 build-T18 e2e-T18 demo-T18 test-T18

# Order matters: T8 rewrites data/calls.json with T7's direct edges plus the
# indirect ones, T22 adds driver-model edges, T23 then adds the assembly entry path
# (asm symbols, objdump edges), T25 marks the indirect edges T20's boot trace observed
# as confirmed (needs every edge source in place), and T14 reads the merged calls;
# T17 packs everything last.
data-T18:
	$(MAKE) data-T1 KERNEL_REPO=$(T18_REPO)
	$(MAKE) churn-T3 KERNEL_REPO=$(T18_REPO)
	$(MAKE) data-T6
	$(MAKE) symbols-T7
	$(MAKE) indirect-T8
	$(MAKE) drivers-T22
	$(MAKE) asm-T23
	$(MAKE) confirm-T25
	$(MAKE) initcalls-T21
	$(MAKE) context-T14
	$(MAKE) package-src-T17

verify-T18:
	$(PYTHON) pipeline/T18/verify.py --repo $(T18_REPO) --map $(T18_MAP)

build-T18:
	cd web && npx vite build

e2e-T18: build-T18
	@cd web && (npx vite preview --port $(T18_PORT) --strictPort --host 127.0.0.1 > /dev/null 2>&1 & echo $$! > ../.t18-preview.pid)
	@sleep 3
	$(PYTHON) pipeline/T18/e2e.py --url http://127.0.0.1:$(T18_PORT)/; s=$$?; kill $$(cat .t18-preview.pid); rm -f .t18-preview.pid; exit $$s

demo-T18: build-T18
	@echo "Kernel City (integrated): http://127.0.0.1:$(T18_PORT)/   fixtures: http://127.0.0.1:$(T18_PORT)/?fixtures=1"
	cd web && npx vite preview --port $(T18_PORT) --strictPort --host 127.0.0.1

test-T18:
	$(PYTHON) -m pytest -q tests/test_check_refs.py
	cd web && npx tsc --noEmit && npx vitest run src/T18
