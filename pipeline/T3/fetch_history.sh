#!/usr/bin/env bash
# Extend a repo made by pipeline/T0/fetch_kernel.sh with the commit history T3
# needs for its churn window (default v7.0..28a2330): commits and trees only,
# never blobs (--filter=blob:none).
#
#   pipeline/T3/fetch_history.sh /path/to/linux [FROM_TAG]
#
# Steps:
# 1. Fetch FROM_TAG and every release tag after it, plus the pinned commit,
#    with --shallow-exclude=<tag before FROM_TAG> (blob:none: commits + trees).
# 2. T0's script deepens with --filter=tree:0, so some commits inside the window
#    exist locally without their trees. Fetch those root trees in one request.
# 3. Deepen (blob:none) until no shallow-boundary commit lies inside FROM..COMMIT.
#    A boundary inside the window hides that commit's parents: the history looks
#    shorter and diffs against the cut point count whole files as changed.
# extract_churn.py re-checks all of this and refuses to run on incomplete history.
set -euo pipefail

DEST=${1:?usage: fetch_history.sh DEST [FROM_TAG]}
FROM=${2:-v7.0}
EXCLUDE=${SHALLOW_EXCLUDE:-v6.19}
COMMIT=28a23309c8e40d651faf4cc3cc9b71458a11b987
cd "$DEST"
[ -d .git ] || { echo "error: $DEST is not a repo; run pipeline/T0/fetch_kernel.sh first" >&2; exit 1; }

# Other sessions may fetch into this repo at the same time. A fetch that loses
# the race for .git/shallow.lock fails at once, so wait for the lock and retry.
fetch() {
    local i
    for i in $(seq 1 30); do
        while [ -e .git/shallow.lock ]; do echo "waiting for a concurrent fetch in $DEST"; sleep 10; done
        git "$@" && return 0
        echo "fetch failed (attempt $i), retrying in 15s"; sleep 15
    done
    return 1
}

# 1. tags in the window, from the remote's list (release tags v7.x and v7.x-rcN)
mapfile -t TAGS < <(git ls-remote --tags origin 'v7.*' | awk '{print $2}' | grep -v '\^{}$' \
                    | sed 's#refs/tags/##' | sort -V)
refspecs=()
for t in "${TAGS[@]}"; do refspecs+=("refs/tags/$t:refs/tags/$t"); done
echo "fetching $COMMIT and ${#TAGS[@]} tags, shallow-exclude=$EXCLUDE"
fetch fetch --no-tags --filter=blob:none --shallow-exclude="$EXCLUDE" origin "$COMMIT" "${refspecs[@]}"
git cat-file -e "$FROM^{commit}"

# 2. trees missing for window commits or their boundary parents. rev-list
#    --missing=print reports them with a leading "?" and never lazy-fetches.
fetch_missing_trees() {
    local b
    b=$(git rev-list --boundary "$FROM..$COMMIT" | sed -n 's/^-//p')
    { git rev-list --objects --filter=blob:none --missing=print "$FROM..$COMMIT"
      [ -z "$b" ] || git rev-list --objects --filter=blob:none --missing=print --no-walk $b
    } | sed -n 's/^?//p' | sort -u > .git/kc-trees
    local n; n=$(wc -l < .git/kc-trees)
    echo "missing trees in $FROM..: $n"
    if [ "$n" -gt 0 ]; then
        fetch -c fetch.negotiationAlgorithm=noop fetch origin --no-tags --no-write-fetch-head \
            --recurse-submodules=no --filter=blob:none --stdin < .git/kc-trees
    fi
    rm -f .git/kc-trees
}
fetch_missing_trees

# 3. deepen until the window has no shallow boundary inside it
for i in $(seq 1 40); do
    inside=0
    if [ -f .git/shallow ]; then
        inside=$(git rev-list "$FROM..$COMMIT" | grep -c -F -f .git/shallow || true)
    fi
    echo "boundary commits inside $FROM..: $inside"
    [ "$inside" = 0 ] && break
    fetch fetch --no-tags --filter=blob:none --deepen=200 origin "$COMMIT"
done
[ "$inside" = 0 ] || { echo "error: history still incomplete" >&2; exit 1; }
fetch_missing_trees    # deepening may expose more tree-less commits from T0's fetch
echo "ok: $FROM..$COMMIT has $(git rev-list --count "$FROM..$COMMIT") commits"
