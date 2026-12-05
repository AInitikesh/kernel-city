import { defineConfig } from "vite";

// Root config owned by T0. Fixtures and data are served from the repo root so
// modules can fetch("/fixtures/samples/layout.sample.json") or "/data/...".
export default defineConfig({
  server: { fs: { allow: [".."] } },
  publicDir: false,
  test: { include: ["src/**/*.test.ts"] },
} as never);
