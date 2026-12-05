// Production build of the T17 demo page only (make measure-T17), so the
// first-view measurement uses real minified chunks. Same settings as web/vite.config.ts.
import { resolve } from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  root: resolve(__dirname, "../.."),
  publicDir: false,
  server: { fs: { allow: [".."] } },
  build: {
    outDir: resolve(__dirname, "../../dist/T17"),
    emptyOutDir: true,
    manifest: true,
    rollupOptions: { input: { demo: resolve(__dirname, "demo.html") } },
  },
});
