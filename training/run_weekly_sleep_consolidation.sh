#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
DB_PATH="${1:-${HOME}/.arletex/arletex.sqlite}"
ZIP_OUT="${2:-${HOME}/Downloads/arle-training.zip}"

cd "$PROJECT_DIR"
echo "[weekly-sleep] Exporting live DB ($DB_PATH)..."
python3 training/build_dataset.py --db "$DB_PATH"
python3 training/sleep_consolidation.py --db "$DB_PATH" --out training/data/sleep_sft.jsonl
python3 training/dpo_flywheel.py --db "$DB_PATH" --out training/data/dpo_dataset.jsonl --sft-out training/data/sft_dataset.jsonl
python3 training/merge_datasets.py

mkdir -p "$(dirname "$ZIP_OUT")"
rm -f "$ZIP_OUT"
zip -rq "$ZIP_OUT" training/ -x "training/outputs/*" "training/__pycache__/*"
echo "[weekly-sleep] Ready for Colab Pro -> $ZIP_OUT"
ls -lh "$ZIP_OUT"
