// Write the SYNTHETIC bundling stress case (calls + layout) so both can be schema-checked:
//   cd web && npx vite-node src/T10/dumpSynthetic.ts <calls.json> <layout.json>
// Output is not kernel data; never put it in data/.
import { writeFileSync } from "node:fs";
import { syntheticBusyCase } from "./synthetic";

const [callsOut, layoutOut] = process.argv.slice(2);
if (!callsOut || !layoutOut) throw new Error("usage: dumpSynthetic.ts <calls.json> <layout.json>");
const c = syntheticBusyCase();
writeFileSync(callsOut, JSON.stringify(c.calls));
writeFileSync(layoutOut, JSON.stringify(c.layout));
