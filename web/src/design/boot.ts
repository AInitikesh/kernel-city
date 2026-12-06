// Boot (T26): theme first, then watch #app. main.ts writes its progress and
// errors into #app as text; the loading screen mirrors that text and fades out
// once the shell (.kc-shell) is mounted. No change to main.ts was needed.
import { initTheme } from "./theme";

initTheme();

const boot = document.getElementById("kc-boot");
const msg = document.getElementById("kc-boot-msg");
const app = document.getElementById("app");

function done(): void {
  if (!boot || boot.classList.contains("is-done")) return;
  // Two frames: let the scene draw its first frame under the cover.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    boot.classList.add("is-done");
    setTimeout(() => boot.remove(), 600);
  }));
}

function sync(): void {
  if (!app) return;
  if (app.querySelector(".kc-shell")) return done();
  const text = app.textContent?.trim();
  if (text && msg) {
    msg.textContent = text;
    msg.classList.toggle("is-error", /fail|error/i.test(text));
  }
}

if (boot && app) {
  sync();
  new MutationObserver(sync).observe(app, { childList: true, characterData: true, subtree: false });
} else done();
