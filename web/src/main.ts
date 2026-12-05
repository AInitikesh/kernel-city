// Placeholder entry (T0). T5 (app shell) replaces this with the UI frame and
// mounts the T4 scene; other tasks plug into what T5 exposes.
const app = document.getElementById("app");
if (app) app.textContent = "Kernel City scaffold: see web/src/<task>/ modules.";
