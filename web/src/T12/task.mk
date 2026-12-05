# T12 build-config overlay. Included by the root Makefile.
T12_PORT ?= 5192
T12_OVERLAY ?= data/overlay/config-arm64-defconfig.json

.PHONY: demo-T12 test-T12

# Typecheck, T12 tests, and the input overlay T12 reads must validate and be reference-clean.
test-T12:
	cd web && npx tsc --noEmit && npx vitest run src/T12
	$(PYTHON) tools/validate.py $(T12_OVERLAY)
	$(PYTHON) tools/check_refs.py $(T12_OVERLAY)

# Serves the full app (T5 shell + T4 city) with the overlay on, plus T12's standalone page.
demo-T12:
	@test -d web/node_modules || (cd web && npm ci)
	@echo "App, overlay on:  http://localhost:$(T12_PORT)/#view=city&file=mm/nommu.c&overlays=config   (B toggles)"
	@echo "Standalone:       http://localhost:$(T12_PORT)/src/T12/demo.html"
	@echo "Full kernel:      http://localhost:$(T12_PORT)/src/T12/demo.html?data=1&focus=fs/btrfs/inode.c   (needs local data/, see docs/handoff/T12.md)"
	cd web && npx vite --port $(T12_PORT) --strictPort
