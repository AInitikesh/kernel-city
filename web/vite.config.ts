import { readFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";

// Google Analytics (GA4), configured in web/analytics.json. With no measurement id the
// page gets no tag at all. With one, the tag loads only on the listed hosts (the GitHub
// Pages site), so the LAN server, dev servers and the e2e runs are never counted.
// Hash changes (tours: #tour=<id>&step=<n>) are sent as page views.
function analytics(): Plugin {
  const cfg = JSON.parse(readFileSync(new URL("./analytics.json", import.meta.url), "utf8")) as {
    ga_measurement_id?: string;
    hosts?: string[];
  };
  const id = (cfg.ga_measurement_id ?? "").trim();
  if (id && !/^G-[A-Z0-9]+$/.test(id)) throw new Error(`analytics.json: bad GA4 measurement id ${id}`);
  const hosts = JSON.stringify(cfg.hosts ?? []);
  return {
    name: "kc-analytics",
    transformIndexHtml: {
      order: "post",
      handler(html, ctx) {
        if (!id || !ctx.path.endsWith("index.html")) return html;
        const tag = `<script>
      (function () {
        if (${hosts}.indexOf(location.hostname) < 0 || navigator.webdriver) return;
        var s = document.createElement("script");
        s.async = true;
        s.src = "https://www.googletagmanager.com/gtag/js?id=${id}";
        document.head.appendChild(s);
        window.dataLayer = window.dataLayer || [];
        function gtag() { dataLayer.push(arguments); }
        window.gtag = gtag;
        gtag("js", new Date());
        gtag("config", "${id}", { page_location: location.href });
        addEventListener("hashchange", function () {
          gtag("event", "page_view", { page_location: location.href, page_title: document.title });
        });
      })();
    </script>`;
        return html.replace("</head>", `    ${tag}
  </head>`);
      },
    },
  };
}

// Root config owned by T0. Fixtures and data are served from the repo root so
// modules can fetch("/fixtures/samples/layout.sample.json") or "/data/...".
export default defineConfig({
  plugins: [analytics()],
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
