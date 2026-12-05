# T5 app shell. `make demo-T5` checks types, runs the T5 tests, then serves the
# shell on http://localhost:$(T5_PORT)/ with the stub scene and fixture data.
T5_PORT ?= 5175

.PHONY: demo-T5 test-T5 build-T5

test-T5:
	cd web && npx tsc --noEmit && npx vitest run src/T5

build-T5:
	cd web && npx vite build

demo-T5: test-T5
	@echo "Kernel City shell: open http://localhost:$(T5_PORT)/  (Ctrl+K search, ? keyboard map, Ctrl+C to stop)"
	cd web && npx vite --port $(T5_PORT) --strictPort
