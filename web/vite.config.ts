import { defineConfig } from "vite";

// Root config owned by T0. Fixtures and data are served from the repo root so
// modules can fetch("/fixtures/samples/layout.sample.json") or "/data/...".
export default defineConfig({
  server: { fs: { allow: [".."] } },
  // web/public holds files served at the site root under fixed names (og-image.png,
  // the link-preview image, whose absolute URL is in index.html).
  publicDir: "public",
  // Relative asset URLs, so web/dist works from any path: the LAN server's root or a
  // GitHub Pages project site under /<repo>/.
  base: "./",
  // T26: build the design gallery (design.html) next to the app.
  build: { rollupOptions: { input: { main: "index.html", design: "design.html" } } },
  test: { include: ["src/**/*.test.ts"] },
} as never);
