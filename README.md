# Kernel City

**Live site: https://ainitikesh.github.io/kernel-city/**, no install needed; it runs in the browser
(desktop or phone). Try a guided tour:
[arm64 boot, first instruction to PID 1](https://ainitikesh.github.io/kernel-city/#tour=boot-arm64&step=1)
or [how a platform driver binds](https://ainitikesh.github.io/kernel-city/#tour=driver-virtio-mmio&step=1).

[![Demo: the city, the arm64 boot tour stepping to start_kernel, and the real QEMU boot trace replaying the virtio-mmio probe](docs/promo/kernel-city-demo.gif)](https://ainitikesh.github.io/kernel-city/)

<p>
  <a href="https://ainitikesh.github.io/kernel-city/"><img src="docs/screenshots/city-dark.webp" width="49%" alt="The kernel as a city: every file is a building, districts are directories (dark theme)"></a>
  <a href="https://ainitikesh.github.io/kernel-city/#tour=boot-arm64&step=4"><img src="docs/screenshots/tour-boot-light.webp" width="49%" alt="A guided tour step: __primary_switched calls start_kernel, with the call graph and the assembly source (light theme)"></a>
</p>

A 38-second video version for sharing is in [docs/promo/kernel-city-demo.mp4](docs/promo/kernel-city-demo.mp4).

Kernel City is a 3D code map of the Linux kernel, and the developer mode of Linux Tower.
Every file in the tree is a building. Its footprint and height come from its size, and
buildings are packed into districts by directory. Roads are call edges. You can open any
file's source at the pinned commit, follow callers and callees, and turn on overlays: build
config, sleep and lock context, churn history, maintainers and a trace replay. A 2D map and
a call-graph view are there for machines where the 3D city is too heavy.

It is a static web app (TypeScript + three.js) on top of data extracted from one kernel tree.

## The pinned kernel

| | |
|---|---|
| Tree | torvalds/linux master, **7.4-rc5 at `28a23309c8e4`** (`28a23309c8e40d651faf4cc3cc9b71458a11b987`, `v7.4-rc5-539-g28a23309c8e4`, 2026-12-04) |
| Build config | **arm64 `defconfig`**, built with `LLVM=1` (clang/lld 19) |
| Call graph | libclang over that build's `compile_commands.json`, plus initializer scanning for function pointers |

Everything shown comes from that tree: 97,291 files, 221,914 functions and 915,460 call
edges, 117,505 of them indirect. Function names were checked against the build's `System.map`,
and callers against `git grep` (see `docs/handoff/T18.md`).

## Layout of the repo

```
contracts/      JSON schemas for every generated document
fixtures/       a small verbatim slice of the tree (mm/, fs/ core, fs/ext4, block/) for tests and CI
pipeline/Txx/   Python extractors (tree, build, history, layout, symbols, calls, context, packaging, checks, LAN server)
web/            the app (Vite); web/src/Txx/ per task, web/src/main.ts wires them together
data/           generated output, gitignored (except data/overlay/*.json); rebuilt by make
docs/handoff/   one note per task: what was built, how to run it, what is missing
```

`AGENTS.md` has the rules the build sessions followed.

## Design system and phones

The UI has a dark "Neon night" and a light "Bright daylight" theme (it follows the device;
`Shift+L` or the sun/moon button switches and remembers), and a phone layout with a draggable
bottom sheet. Tokens, components and layout rules: [`docs/design-system.md`](docs/design-system.md).
Gallery of every token and component: `make demo-T26`, then open `/design.html`.
Screenshots: [`docs/design/screenshots/`](docs/design/screenshots/).

## Guided tours

Press `G` (or the **Tours** button in the top bar; on phones it is a tab of the bottom sheet) for
step-by-step walkthroughs that drive the views and explain what you see:

- **arm64 boot: first instruction to PID 1**: `_text`, head.S, `start_kernel()`, `setup_arch()`,
  `rest_init()`, `kernel_init()`, the initcall levels, then the real QEMU boot trace up to
  `run_init_process()`.
- **How a platform driver binds: virtio-mmio on QEMU virt**: initcall, registration, bus match
  against the device tree's compatible string, probe (a trace-confirmed edge).
- **Initcall levels explained**: each level, its count in this build, examples in link order.
- **Where the root filesystem gets populated**: `populate_rootfs()` and the cpio unpacker.
- **A read(2) through ext4 into the page cache**: works on the fixture slice too (`?fixtures=1`).

Each step says whether it shows static analysis or what the QEMU boot trace observed. Links like
`#tour=boot-arm64&step=5` open a step directly, and Back/Forward step through a tour. Every id,
count and number in the tours is checked against the data by `make check-T24`. How to write
one: [`docs/tours.md`](docs/tours.md).

## Requirements

- Python 3.10+ with `pip install -r requirements-dev.txt` (jsonschema, pytest).
- Node 20+ and npm: `cd web && npm ci`.
- To rebuild the data, you also need:
  - **a kernel clone at the pin.** `pipeline/T0/fetch_kernel.sh <dir>` does a shallow fetch of
    `28a2330` plus the `v7.4-rc4`/`v7.4-rc5` tags.
  - **docker** (or podman) for T2's kernel build. The image is `kernel-city/t2-build:llvm`
    (Debian trixie, clang/lld/llvm 19, python3-clang).
  - **disk:** about 40 GB free for the arm64 build tree. `data/` takes about 400 MB (raw
    documents, of which `calls.json` is 267 MB), plus 283 MB for `data/pkg`. `web/dist` is
    another 284 MB.
- For the browser checks (`make e2e-T18`, `make release-T19`): Python Playwright with Chromium
  (`python3 -m playwright install chromium`).

Without `data/`, the app builds and runs on the committed fixture pack (`web/src/T17/fixture-pkg`).
CI works this way: `make ci`.

## Rebuilding the data

The default paths are the reference machine's. Override them on the command line.

```sh
pipeline/T0/fetch_kernel.sh ~/src/linux-kc              # kernel clone at the pin
make build-T2 T2_REPO=~/src/linux-kc                     # docker: arm64 defconfig, LLVM=1, compile_commands.json,
                                                          # data/build/arm64-defconfig/ (about 40 GB of build tree)
make data-T18 T18_REPO=~/src/linux-kc T17_REPO=~/src/linux-kc
```

`make data-T18` runs the rest of the pipeline in this order. The order matters, because T8
rewrites `calls.json` and T14 reads the merged result:

1. `data-T1`: tree, line counts, MAINTAINERS, Kconfig (`data/tree.json`)
2. `churn-T3`: commits per file (`data/churn.json`)
3. `data-T6`: layout (`data/layout.json`)
4. `symbols-T7`: functions and direct calls, through libclang over T2's build (`data/symbols.json`, `data/calls.json`)
5. `indirect-T8`: `.field = fn` initializers, merged into `calls.json` as unconfirmed edges
6. `context-T14`: `might_sleep()`, `cond_resched()` and lock calls (`data/context.json`)
7. `package-src-T17`: everything packed into `data/pkg/`, including the source packs (every file's bytes
   at the pin, blob ids re-hashed). This step verifies that every part decodes back to its input.

Then `make verify-T18` checks the data against `System.map` and `git grep`.

## Building

```sh
make build-T19
```

This runs `vite build` into `web/dist`, with every T17 part and the 1,395 source packs. The
result is about 284 MB in 1,570 files. It is a plain static site, so any static file server
works. The first view is about 1.4 MB with HTTP gzip and 2.0 MB without it. Everything else
loads when you need it: shards per selection, the source pack when a file is opened, and
overlays when they are turned on.

If `data/pkg` is missing, the build falls back to the fixture pack and says so.

## Serving on the local network

```sh
make serve-lan                    # foreground; Ctrl+C stops it
make serve-lan LAN_PORT=8123      # another port
```

This serves `web/dist` on `0.0.0.0`, port 8090 by default (8080 was already taken on the
reference machine). It prints the URLs to open from other devices, one for each LAN IPv4
address of the machine. Docker bridges and loopback are left out.

The server is `pipeline/T19/serve_lan.py`, which uses only the Python standard library:

- It is read-only. Only GET and HEAD are allowed, and anything else gets 405. There are no
  directory listings, and nothing outside `web/dist` is served (not through `..`, and not
  through symlinks).
- T17's `.gz` parts are sent as raw gzip bytes (`application/octet-stream`) with no
  `Content-Encoding` header. The page inflates them itself.
- The hashed files in `/assets/` are cached as immutable. `index.html` is not cached.

Background mode, with the PID and log in `.serve-lan/` (gitignored):

```sh
make serve-lan-bg
make stop-lan
```

**Firewall.** `make lan-firewall` reports the ufw and firewalld state for the port. It changes
nothing. If ufw is active with an incoming policy of DROP, other devices can't connect until
you allow the port. For example, for a 192.168.1.0/24 LAN:

```sh
sudo ufw allow from 192.168.1.0/24 to any port 8090 proto tcp comment 'Kernel City'
sudo ufw delete allow from 192.168.1.0/24 to any port 8090 proto tcp     # undo
```

**Source verification over the LAN.** Browsers treat plain `http://` to a LAN address as an
insecure context, so `crypto.subtle` isn't available there. The source pane still shows every
file, but its badge reads "unverified @ 28a23309c8e4" instead of the blob id it hashed. The
check does run on `http://localhost:<port>/` on the serving machine.

**Release check:** `make release-T19` builds, starts the server in the background, and runs
T18's 15 end-to-end browser checks and T19's LAN checks at the machine's LAN address. It then
stops the server. T18's "blob verified" check can't pass at a plain-http LAN address (see
above). That one failure is allowed; any other failure fails the target.

These checks run from the serving machine itself, so they can't show whether the firewall lets
other devices in. Check that from a second device.

## Publishing on GitHub Pages

The build is a static site with relative asset URLs, so `web/dist` also works as a
GitHub Pages project site under `/kernel-city/`. GitHub cannot rebuild it (the data comes
from a local kernel build and is not committed), so you push the build you tested:

```sh
make build-T19                                   # web/dist from data/pkg
make deploy-pages DRY_RUN=1                      # optional: build the branch in .pages-deploy/, push nothing
make deploy-pages PAGES_REMOTE=git@github.com:<user>/kernel-city.git   # or set an 'origin' remote
```

`deploy-pages` force-pushes `web/dist` to the `gh-pages` branch as one commit, replacing the
branch each time so old builds (about 290 MB each) do not pile up. It checks the GitHub
limits first (site under 1 GB, every file under 100 MB) and adds `.nojekyll`. Once, in the
repo: Settings, Pages, Deploy from a branch, `gh-pages`, `/ (root)`. The site is then at
`https://<user>.github.io/kernel-city/`. A Pages site is public, including the kernel
source excerpts it serves (GPL-2.0, from the pinned tree).

## Keyboard map

Press `?` in the app for the live list.

| Key | Action |
|---|---|
| `Ctrl+K` | command palette (files, directories, all 221,914 functions; `@name` for functions) |
| `/` | search files |
| `?` | keyboard map |
| `Esc` | close dialog, or clear the selection |
| `1` / `2` / `3` | City (3D) / Map (2D) / Call graph |
| `F` | fly to the selection |
| `H` | show the whole city |
| `U` | go up: function, then file, then directory |
| `Alt+Left` / `Alt+Right` | back / forward |
| `I` | inspector |
| `Shift+L` | switch dark / light theme |
| `C` | copy a link to this view |
| `S` | source pane |
| `[` / `]` | source: previous / next function |
| `D` | source: show or hide kernel-doc |
| `R` | roads (caller and callee arcs) |
| `{` / `}` | roads: back to one hop / one more hop |
| `=` / `-` | call graph: one more hop / one fewer |
| `B` | build-config overlay (fog for files not built in arm64 defconfig) |
| `X` | context overlay (may sleep, atomic, locks) |
| `Y` | history overlay |
| `Shift+Left` / `Shift+Right` | history: previous / next tag |
| `Shift+Y` | history: play / pause |
| `O` | owners overlay (MAINTAINERS signboards) |
| `Shift+O` | owners: board density |
| `T` | trace overlay |
| `,` / `.` | trace: step back / forward |
| `<` / `>` | trace: previous / next call into another file |
| `P` | trace: play / pause |
| `G` | Tours panel (guided walkthroughs) |
| `Shift+N` / `Shift+P` | tour: next / previous step |
| `Shift+G` | tour: exit (restores your overlays) |

## Known gaps

- **The per-tag layouts are synthetic.** No real per-tag tree or layout was produced, because
  fetching the tag trees' blobs wasn't approved.
  - In the app, the history overlay uses real churn (`data/churn.json` from T3, v7.0 to the
    pin, 30 steps) on the pin's layout. Heights are the pin's, and only when each file
    appeared changes from step to step.
  - Per-tag layouts exist only as SYNTHETIC ones (`make synth-T15`, T15's demo page with
    `?src=synthetic`). They show a red banner.
- **The trace is synthetic.** The bundled trace (T13) wasn't captured with `trace-cmd`. It has
  a red SYNTHETIC banner and confirms no edges. A real `trace-cmd report` function_graph
  capture is still needed.
- **60 fps on a real GPU hasn't been measured.** Headless Chromium has no usable GPU. On a
  machine with a GPU, open these benchmark links and read the BENCH line (or
  `window.__T4_BENCH`):
  - `make demo-T4`, then `http://localhost:5174/src/T4/demo.html?synthetic=100000&bench=1`
    (100k synthetic buildings, 10 s orbit) and `http://localhost:5174/src/T4/demo.html?bench=1`
    (fixture control);
  - `make demo-T11`, then `http://localhost:5181/src/T11/demo.html?data=real&bench=1`
    (2D map on the real layout);
  - `make demo-T15`, then `http://localhost:5185/src/T15/demo.html?bench=1`
    (rise and sink, 97k buildings);
  - the integrated app: `make demo-T18`, open `http://127.0.0.1:5219/`, and read the fps in
    the status bar while orbiting.

  The real layout makes 682 render chunks (draw calls). Look there first if the result is
  under 60.
- **T7 records one edge per caller–callee pair**, at the first call line. A second call to the
  same callee in the same function has no edge of its own. Callers and callees are complete,
  but the source pane's per-line call gutter and the trace's per-line matching miss those
  lines (about 8.5% of call sites in T18's `git grep` sample).
- Smaller items are listed in `docs/handoff/T17.md`, `T18.md` and `T19.md`. They include
  palette latency (about 150 ms per keystroke), legends clipping with every overlay on and the
  source pane open, and an unverified source badge over plain-http LAN.

## Support

If Kernel City helps you, you can [buy me a coffee](https://buymeacoffee.com/ernitikeshv).
The app links there from the ☕ button in the top bar (in the menu on phones). It is a plain
link: no third-party script is loaded.

## Analytics

The GitHub Pages site can report visits to Google Analytics (GA4). Put the measurement id
(`G-...`) in `web/analytics.json`, then `make build-T19` and `make deploy-pages`. With an empty
id the page has no tag. The tag runs only on the hosts listed there (the Pages site), so the
LAN server, dev servers and automated browsers are never counted. Tour steps
(`#tour=...&step=...`) are counted as page views.

The visible visitor counter (top bar; Support section of the phone menu) uses the free
[Abacus](https://jasoncameron.dev/abacus/) counter, set in the same file under
`visitor_counter`. It counts each browser once on the Pages site, only reads elsewhere, and
hides itself if the service is unreachable.

## License

Kernel City's own code and docs are under the [MIT license](LICENSE). Linux kernel
material is not: the verbatim files in `fixtures/src/`, `fixtures/MAINTAINERS.slice`, and
the kernel source text in generated data and in the built site stay under the kernel's
licenses (GPL-2.0, per each file's SPDX line). Details are in [NOTICE](NOTICE).

