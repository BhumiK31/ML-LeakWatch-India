#!/usr/bin/env bash
# Bootstrap a fresh clone end-to-end: hydrate gitignored CSVs, train the ML
# model, score districts, and seed the backend DB. Idempotent — safe to
# re-run; each step is a no-op when its output already exists in the form
# the next step expects (see comments).
#
# Usage:
#     tools/bootstrap.sh              # full sequence
#     tools/bootstrap.sh --skip-train # reuse the existing artifact + CSV
#                                     #   (only re-seeds the DB)
#
# Run from the repo root with the project's Python env active.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$REPO_ROOT"

SKIP_TRAIN=0
for arg in "$@"; do
    case "$arg" in
        --skip-train) SKIP_TRAIN=1 ;;
        -h|--help)
            sed -n '2,12p' "$0" | sed 's/^# \{0,1\}//'
            exit 0
            ;;
        *)
            echo "unknown arg: $arg" >&2
            exit 2
            ;;
    esac
done

step() { printf '\n\033[1;36m==> %s\033[0m\n' "$*"; }

step "1/4 hydrate gitignored CSVs from csv-reference/"
python -m tools.hydrate_data

if [[ "$SKIP_TRAIN" -eq 0 ]]; then
    step "2/4 train ML model"
    python -m ml.train --scheme MGNREGA

    step "3/4 score districts"
    python -m ml.score --scheme MGNREGA
else
    step "2-3/4 skipped (--skip-train); reusing existing artifact + scores CSV"
fi

step "4/4 seed backend SQLite DB"
python -m backend.seed

printf '\n\033[1;32mbootstrap complete.\033[0m start the API with:\n'
printf '    uvicorn backend.main:app --reload\n'
