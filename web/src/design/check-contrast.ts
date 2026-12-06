// `make contrast-T26`: print every contrast check; exit 1 if one fails.
//   npx vite-node src/design/check-contrast.ts [--all]
import { auditAll, formatChecks } from "./contrast";

const checks = auditAll();
console.log(formatChecks(checks, process.argv.includes("--all")));
if (checks.some((c) => !c.ok)) process.exit(1);
