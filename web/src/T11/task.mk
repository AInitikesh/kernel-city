# T11 2D map and call graph. Included by the root Makefile.
T11_PORT ?= 5181

.PHONY: demo-T11 test-T11 bench-T11

test-T11:
	cd web && npx tsc --noEmit && npx vitest run src/T11

# Node benchmark on data/ (falls back to the fixture layout when data/layout.json is missing).
bench-T11:
	@if [ -f data/layout.json ] && [ -f data/symbols.json ] && [ -f data/calls.json ]; then \
	  cd web && NODE_OPTIONS=--max-old-space-size=8192 npx vite-node src/T11/bench.ts ../data/layout.json ../data/symbols.json ../data/calls.json; \
	elif [ -f data/layout.json ]; then cd web && npx vite-node src/T11/bench.ts ../data/layout.json; \
	else cd web && npx vite-node src/T11/bench.ts ../fixtures/samples/layout.sample.json ../fixtures/samples/symbols.sample.json ../fixtures/samples/calls.sample.json; fi

# Full app (Map 2D = key 2, Call graph = key 3) plus the standalone page.
demo-T11:
	@test -d web/node_modules || (cd web && npm ci)
	@echo "App, 2D map:      http://localhost:$(T11_PORT)/#view=map&file=mm/filemap.c"
	@echo "App, call graph:  http://localhost:$(T11_PORT)/#view=graph&sym=fs/read_write.c:vfs_read   (= / - hops)"
	@echo "Standalone map:   http://localhost:$(T11_PORT)/src/T11/demo.html            (?data=real for data/layout.json, &bench=1 to benchmark)"
	@echo "Standalone graph: http://localhost:$(T11_PORT)/src/T11/demo.html?view=graph&focus=fs/read_write.c:vfs_read"
	cd web && npx vite --port $(T11_PORT) --strictPort
