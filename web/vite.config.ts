import { defineConfig } from "vite";

// Root config owned by T0. Fixtures and data are served from the repo root so
// modules can fetch("/fixtures/samples/layout.sample.json") or "/data/...".
export default defineConfig({
  server: { fs: { allow: [".."] } },
  publicDir: false,
  // T26: build the design gallery (design.html) next to the app.
  build: { rollupOptions: { input: { main: "index.html", design: "design.html" } } },
  test: { include: ["src/**/*.test.ts"] },
} as never);
