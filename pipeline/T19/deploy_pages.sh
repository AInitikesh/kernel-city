#!/usr/bin/env bash
# Publish web/dist to a GitHub Pages branch, as one commit that replaces the branch
# each time (old builds do not pile up in the repo's history).
#
#   pipeline/T19/deploy_pages.sh                 push to the "origin" remote's gh-pages
#   PAGES_REMOTE=git@github.com:<user>/kernel-city.git pipeline/T19/deploy_pages.sh
#   DRY_RUN=1 pipeline/T19/deploy_pages.sh       build the branch in .pages-deploy/, push nothing
#
# GitHub cannot rebuild the site itself (data/ comes from a local kernel build and is
# not committed), so this pushes the web/dist you built with `make build-T19`.
# Then, once: repo Settings -> Pages -> Deploy from a branch -> gh-pages, / (root).
set -euo pipefail

ROOT=$(cd "$(dirname "$0")/../.." && pwd)
DIST="$ROOT/web/dist"
WORK="$ROOT/.pages-deploy"
BRANCH=${PAGES_BRANCH:-gh-pages}
REPO_NAME=${PAGES_REPO_NAME:-kernel-city}

die() { echo "deploy-pages: $*" >&2; exit 1; }

[ -f "$DIST/index.html" ] || die "no web/dist/index.html; run: make build-T19"
# The build must use relative asset URLs (vite base "./") to work under /$REPO_NAME/.
grep -q 'src="/assets/' "$DIST/index.html" && die "web/dist uses root-relative /assets/ URLs; rebuild with vite base './'"

# GitHub Pages limits: published site <= 1 GB, any file < 100 MB (git push refuses more).
size_kb=$(du -sk "$DIST" | cut -f1)
[ "$size_kb" -lt 1000000 ] || die "web/dist is $((size_kb / 1024)) MB; GitHub Pages allows 1 GB"
big=$(find "$DIST" -type f -size +95M | head -1)
[ -z "$big" ] || die "$big is over 95 MB; GitHub refuses files over 100 MB"

src=$(git -C "$ROOT" rev-parse --short HEAD)
dirty=""; git -C "$ROOT" diff --quiet HEAD -- web pipeline || dirty=" (uncommitted changes)"
# Warn when the build is older than the newest commit touching the app.
last=$(git -C "$ROOT" log -1 --format=%ct -- web)
built=$(stat -c %Y "$DIST/index.html")
[ "$built" -ge "$last" ] || echo "deploy-pages: warning: web/dist is older than the last web/ commit; consider make build-T19" >&2

if [ -z "${DRY_RUN:-}" ]; then
  REMOTE=${PAGES_REMOTE:-$(git -C "$ROOT" remote get-url origin 2>/dev/null || true)}
  [ -n "$REMOTE" ] || die "no remote: set PAGES_REMOTE=git@github.com:<user>/$REPO_NAME.git or add an 'origin' remote"
fi

rm -rf "$WORK"
mkdir -p "$WORK"
cp -a "$DIST/." "$WORK/"
touch "$WORK/.nojekyll"   # serve files as-is; no Jekyll processing

cd "$WORK"
git init -q -b "$BRANCH"
# Same author as the source repo.
for k in user.name user.email; do
  v=$(git -C "$ROOT" config "$k" || true); [ -z "$v" ] || git config "$k" "$v"
done
git add -A
git commit -q -m "Deploy Kernel City from $src$dirty

Built web/dist ($(find . -type f -not -path './.git/*' | wc -l) files, $((size_kb / 1024)) MB), served by GitHub Pages under /$REPO_NAME/."
echo "deploy-pages: branch $BRANCH ready in $WORK: $(git log --oneline -1)"

if [ -n "${DRY_RUN:-}" ]; then
  echo "deploy-pages: DRY_RUN set, nothing pushed"
  exit 0
fi

echo "deploy-pages: force-pushing $BRANCH to $REMOTE (replaces the branch)"
git push --force "$REMOTE" "$BRANCH:$BRANCH"
cd "$ROOT" && rm -rf "$WORK"
echo "deploy-pages: done. First time: repo Settings -> Pages -> Deploy from a branch -> $BRANCH, / (root)."
echo "deploy-pages: the site will be at https://<user>.github.io/$REPO_NAME/ (or your custom domain)."
