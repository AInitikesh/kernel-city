// Write a SYNTHETIC layout to a file so it can be schema-checked:
//   cd web && npx vite-node src/T4/dumpSynthetic.ts <out.json> [files] [seed]
// Output is not kernel data; never put it in data/.
import { writeFileSync } from "node:fs";
import { syntheticLayout } from "./synthetic";

const [out, files = "100000", seed = "1"] = process.argv.slice(2);
if (!out) throw new Error("usage: dumpSynthetic.ts <out.json> [files] [seed]");
writeFileSync(out, JSON.stringify(syntheticLayout({ files: Number(files), seed: Number(seed) })));
