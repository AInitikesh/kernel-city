# T16 owners overlay (district signboards from MAINTAINERS). Included by the root Makefile.
T16_PORT ?= 5186

.PHONY: demo-T16 test-T16

test-T16:
	cd web && npx tsc --noEmit && npx vitest run src/T16

# Serves the app shell + city with the Owners overlay on.
demo-T16:
	@test -d web/node_modules || (cd web && npm ci)
	@echo "Fixtures:    http://localhost:$(T16_PORT)/src/T16/demo.html"
	@echo "Real tree:   http://localhost:$(T16_PORT)/src/T16/demo.html?data=1   (needs data/tree.json + data/layout.json)"
	@echo "Full app:    http://localhost:$(T16_PORT)/#view=city&overlays=owners   (O toggles, Shift+O density)"
	cd web && npx vite --port $(T16_PORT) --strictPort
