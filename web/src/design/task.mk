# T26 design system: tokens, themes, components, phone layout.
#   make tokens-T26     regenerate web/src/design/tokens.css from tokens.ts
#   make contrast-T26   WCAG AA and subsystem-distinctness audit of both themes (exit 1 on failure)
#   make test-T26       types, the design tests, the contrast audit
#   make demo-T26       serve the gallery (both themes) at http://127.0.0.1:$(T26_PORT)/design.html
#   make shots-T26      serve the app, save screenshots to docs/design/screenshots/, run the phone checks
T26_PORT ?= 5226

.PHONY: tokens-T26 contrast-T26 test-T26 demo-T26 shots-T26

tokens-T26:
	cd web && npx vite-node src/design/build-tokens.ts

contrast-T26:
	cd web && npx vite-node src/design/check-contrast.ts

test-T26:
	cd web && npx tsc --noEmit && npx vitest run src/design && npx vite-node src/design/check-contrast.ts

demo-T26: test-T26
	@echo "Kernel City design gallery: http://127.0.0.1:$(T26_PORT)/design.html  (the app is at /; Ctrl+C to stop)"
	cd web && npx vite --port $(T26_PORT) --strictPort --host 127.0.0.1

shots-T26:
	@cd web && (./node_modules/.bin/vite --port $(T26_PORT) --strictPort --host 127.0.0.1 > /dev/null 2>&1 & echo $$! > ../.t26-vite.pid)
	@sleep 4
	$(PYTHON) docs/design/shoot.py --url http://127.0.0.1:$(T26_PORT)/; s=$$?; kill $$(cat .t26-vite.pid); rm -f .t26-vite.pid; exit $$s
