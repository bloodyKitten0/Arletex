#!/usr/bin/env bash
set -euo pipefail

if [ "$#" -lt 3 ]; then
  echo "Usage: $0 <base_hf_model> <adapter_dir> <out_gguf_path> [quant_type=Q4_K_M]"
  exit 1
fi

BASE_MODEL="$1"
ADAPTER_DIR="$2"
OUT_GGUF="$3"
QUANT_TYPE="${4:-Q4_K_M}"

MERGED_DIR="./outputs/merged-fp16"
FP16_GGUF="./outputs/merged-f16.gguf"

echo "[1/3] Merging LoRA adapter into base model..."
python3 - <<PY
import torch
from peft import PeftModel
from transformers import AutoModelForCausalLM, AutoTokenizer

tok = AutoTokenizer.from_pretrained("${BASE_MODEL}", trust_remote_code=True)
base = AutoModelForCausalLM.from_pretrained(
    "${BASE_MODEL}", torch_dtype=torch.float16, trust_remote_code=True
)
merged = PeftModel.from_pretrained(base, "${ADAPTER_DIR}").merge_and_unload()
merged.save_pretrained("${MERGED_DIR}", safe_serialization=True)
tok.save_pretrained("${MERGED_DIR}")
print("Merged model saved to ${MERGED_DIR}")
PY

CONVERT_SCRIPT="${LLAMA_CPP_DIR:-$HOME/llama.cpp}/convert_hf_to_gguf.py"
if [ ! -f "$CONVERT_SCRIPT" ]; then
  echo "ERROR: Set LLAMA_CPP_DIR to your llama.cpp checkout containing convert_hf_to_gguf.py"
  exit 1
fi

echo "[2/3] Converting merged HF model to f16 GGUF..."
python3 "$CONVERT_SCRIPT" "$MERGED_DIR" --outfile "$FP16_GGUF" --outtype f16

echo "[3/3] Quantizing to ${QUANT_TYPE} -> ${OUT_GGUF}..."
mkdir -p "$(dirname "$OUT_GGUF")"
llama-quantize "$FP16_GGUF" "$OUT_GGUF" "$QUANT_TYPE"
echo "Done: $OUT_GGUF"
