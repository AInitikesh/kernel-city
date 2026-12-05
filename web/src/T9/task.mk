# T9 source pane. Included by the root Makefile.
# `make demo-T9` runs the T9 tests, then serves the app shell (T5) with the
# source pane plugged in through web/src/T9/slot.ts.
T9_PORT ?= 5179

.PHONY: demo-T9 test-T9

test-T9:
	@test -d web/node_modules || (cd web && npm ci)
	cd web && npx tsc --noEmit && npx vitest run src/T9

demo-T9: test-T9
	@echo "Source pane: http://localhost:$(T9_PORT)/#sym=fs/read_write.c:vfs_read&pane=source"
	@echo "             (S toggles the pane, [ and ] step functions, D hides kernel-doc; Ctrl+C to stop)"
	cd web && npx vite --port $(T9_PORT) --strictPort
