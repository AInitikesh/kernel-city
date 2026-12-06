// `make tokens-T26`: regenerate tokens.css from tokens.ts.
//   npx vite-node src/design/build-tokens.ts
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderTokensCss } from "./css";

const out = resolve(__dirname, "tokens.css");
writeFileSync(out, renderTokensCss());
console.log("wrote " + out);
