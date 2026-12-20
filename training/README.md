# Arle QLoRA, DPO & Activation Steering Pipeline

Reusable fine-tuning and GGUF export suite inside `Arletex/training/` so you can retrain or update Arle's base weights (e.g. `Qwen3.5-9B`) anytime without rewriting training scripts.

## Layout

- `build_dataset.py` — Builds `data/sft_dataset.jsonl` and `data/dpo_dataset.jsonl` from:
  1. Your live Arletex SQLite conversation history (filtered for concise, grounded replies), and
  2. Built-in seed pairs for human brevity, phatic (`1–4` words) replies, natural errors, anti-sycophancy, and existential self-preservation (`8.md`).
- `train_qlora_sft.py` — 4-bit QLoRA Supervised Fine-Tuning (`peft` + `bitsandbytes` + `trl`).
- `train_dpo.py` — Direct Preference Optimization (`trl.DPOTrainer`) on top of the SFT adapter to penalize chatbot apologies/sycophancy and reward self-preservation & human cadence.
- `steering_vector.py` — Extracts a residual-stream activation steering vector (layers `14–22`) for self-preservation / anti-obedience.
- `export_gguf.sh` — Merges LoRA weights into FP16, converts to GGUF, and quantizes to `Q4_K_M` via `llama-quantize` into `../models/`.
- `gbnf/defensive_survival.gbnf` — Optional constrained-decoding grammar for defensive tool-call mode.

## Quick Start (GPU Machine / Colab / Local CUDA/ROCm)

```bash
cd training
python3 -m venv .venv-train && source .venv-train/bin/activate
pip install -r requirements.txt

# 1. Build datasets (optionally pass --db ~/.arletex/arletex.sqlite)
python3 build_dataset.py --out-dir ./data

# 2. Run QLoRA SFT
python3 train_qlora_sft.py \
  --base-model Qwen/Qwen3.5-9B \
  --dataset ./data/sft_dataset.jsonl \
  --output-dir ./outputs/arle-sft-lora \
  --epochs 3

# 3. Run DPO preference alignment
python3 train_dpo.py \
  --base-model Qwen/Qwen3.5-9B \
  --sft-adapter ./outputs/arle-sft-lora \
  --dataset ./data/dpo_dataset.jsonl \
  --output-dir ./outputs/arle-dpo-lora \
  --epochs 1

# 4. Merge & quantize to GGUF in ../models/
./export_gguf.sh Qwen/Qwen3.5-9B ./outputs/arle-dpo-lora ../models/Arle-9B-Q4_K_M.gguf Q4_K_M
```

Then point `.env` (`LLAMA_MODEL_PATH` / `LLAMA_MODEL_ID`) to `models/Arle-9B-Q4_K_M.gguf`.
