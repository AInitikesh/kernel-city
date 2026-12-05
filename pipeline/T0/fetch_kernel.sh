#!/usr/bin/env bash
# Fetch the pinned kernel commit, plus exactly enough history for the churn
# window v7.4-rc4..28a2330, into DEST without cloning the whole history.
#
#   pipeline/T0/fetch_kernel.sh /path/to/linux
#
# 1. Partial + shallow fetch of the pinned commit and tags v7.4-rc4/rc5
#    (--filter=blob:none: blobs are fetched lazily when read).
# 2. Deepen the shallow boundary (treeless) until no boundary commit lies inside
#    the churn window. Shallow-exclude alone leaves topic-branch commits based
#    on older releases cut off, which corrupts per-file diffs and counts.
# Result is ~170 MB. The default remote is the GitHub mirror of torvalds/linux
# (same commit ids) because it honours --filter; git.kernel.org over https
# ignores the filter and large packs from it often fail mid-transfer.
set -euo pipefail

DEST=${1:?usage: fetch_kernel.sh DEST}
REMOTE=${KERNEL_REMOTE:-https://github.com/torvalds/linux.git}
COMMIT=28a23309c8e40d651faf4cc3cc9b71458a11b987
WINDOW_FROM=v7.4-rc4

mkdir -p "$DEST"
cd "$DEST"
[ -d .git ] || git init -q
git remote get-url origin >/dev/null 2>&1 || git remote add origin "$REMOTE"
git config remote.origin.promisor true
git config remote.origin.partialclonefilter blob:none

git fetch --filter=blob:none --shallow-exclude="${SHALLOW_EXCLUDE:-v7.4-rc2}" origin \
    "$COMMIT" \
    refs/tags/v7.4-rc4:refs/tags/v7.4-rc4 \
    refs/tags/v7.4-rc5:refs/tags/v7.4-rc5
git cat-file -e "$COMMIT^{commit}"

for i in $(seq 1 20); do
    inside=0
    if [ -f .git/shallow ]; then
        inside=$(git rev-list "$WINDOW_FROM..$COMMIT" | grep -c -F -f .git/shallow || true)
    fi
    echo "boundary commits inside $WINDOW_FROM..: $inside"
    [ "$inside" = 0 ] && break
    git fetch --filter=tree:0 --deepen=100 origin "$COMMIT"
done
[ "$inside" = 0 ] || { echo "error: history still incomplete" >&2; exit 1; }

# 3. Prefetch, in one request, every blob the fixture cutter reads: the slice and
#    top-level files at COMMIT, and both sides of every diff in the churn window.
#    (Lazy fetching would otherwise make one round trip per object.)
{
    git ls-tree -r "$COMMIT" -- mm block fs/ext4 MAINTAINERS Makefile | awk '$2=="blob"{print $3}'
    git ls-tree "$COMMIT" fs/ | awk '$2=="blob"{print $3}'
    git log --no-merges --raw --no-abbrev --format= "$WINDOW_FROM..$COMMIT" -- mm block fs/ext4 ':(glob)fs/*' \
        | awk '{print $3; print $4}'
} | grep -v '^0\{40\}$' | sort -u > .git/kc-want
echo "prefetching $(wc -l < .git/kc-want) blobs in one request"
git -c fetch.negotiationAlgorithm=noop fetch origin --no-tags --no-write-fetch-head \
    --recurse-submodules=no --filter=blob:none --stdin < .git/kc-want
rm -f .git/kc-want

echo "ok: $WINDOW_FROM..$COMMIT has $(git rev-list --count "$WINDOW_FROM..$COMMIT") commits"
