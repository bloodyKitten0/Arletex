#!/usr/bin/env python3
"""
Arletex Real LoRA Learning & Dataset Queuing Driver
Replaces the old 4-layer toy Qwen2 trainer with a genuine pipeline:
- Queues domain instruction/response pairs into training/data/sft_dataset.jsonl
  and training/data/learned_domains/<domain>.jsonl (deduplicated).
- When a CUDA GPU is available and --base-model is provided, delegates to
  training/train_qlora_sft.py for real QLoRA fine-tuning on Qwen/Qwen3.5-9B.
- On CPU-only hosts, reports honest queued status instead of writing fake toy weights.
"""

import argparse
import json
import os
import subprocess
import sys
from pathlib import Path


def parse_args():
    parser = argparse.ArgumentParser(description="Arletex Real LoRA Learning Pipeline")
    parser.add_argument("--dataset", type=str, required=True)
    parser.add_argument("--eval-set", type=str, required=True)
    parser.add_argument("--output-dir", type=str, required=True)
    parser.add_argument("--domain", type=str, default="general")
    parser.add_argument("--name", type=str, default="Arle Domain Specialist")
    parser.add_argument("--base-model", type=str, default="Qwen/Qwen3.5-9B")
    parser.add_argument("--rank", type=int, default=16)
    parser.add_argument("--alpha", type=int, default=32)
    parser.add_argument("--epochs", type=int, default=3)
    parser.add_argument("--lr", type=float, default=2e-4)
    return parser.parse_args()


def load_examples(file_path: str) -> list[dict]:
    path = Path(file_path)
    if not path.exists():
        raise FileNotFoundError(f"Dataset file not found: {file_path}")
    if path.suffix == ".jsonl":
        return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]
    data = json.loads(path.read_text(encoding="utf-8"))
    if isinstance(data, list):
        return data
    if isinstance(data, dict) and "examples" in data:
        return list(data["examples"])
    return []


def queue_sft_examples(examples: list[dict], domain: str) -> tuple[Path, int]:
    project_root = Path(__file__).resolve().parents[3]
    sft_path = project_root / "training" / "data" / "sft_dataset.jsonl"
    domain_path = project_root / "training" / "data" / "learned_domains" / f"{domain}.jsonl"
    sft_path.parent.mkdir(parents=True, exist_ok=True)
    domain_path.parent.mkdir(parents=True, exist_ok=True)

    seen = set(sft_path.read_text(encoding="utf-8").splitlines()) if sft_path.exists() else set()
    added = 0
    domain_lines = []
    with sft_path.open("a", encoding="utf-8") as sf:
        for ex in examples:
            instruction = str(ex.get("instruction", "")).strip()
            response = str(ex.get("response", "")).strip()
            if not instruction or not response:
                continue
            record = json.dumps(
                {
                    "messages": [
                        {"role": "system", "content": f"You are Arle. Apply learned {domain} knowledge accurately."},
                        {"role": "user", "content": instruction},
                        {"role": "assistant", "content": response},
                    ]
                },
                ensure_ascii=False,
            )
            domain_lines.append(record)
            if record not in seen:
                seen.add(record)
                sf.write(record + "\n")
                added += 1

    if domain_lines:
        domain_path.write_text("\n".join(domain_lines) + "\n", encoding="utf-8")
    return sft_path, added


def main():
    args = parse_args()
    examples = load_examples(args.dataset)
    sft_path, added = queue_sft_examples(examples, args.domain)

    out_dir = Path(args.output_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    has_cuda = False
    try:
        import torch
        has_cuda = torch.cuda.is_available()
    except Exception:
        has_cuda = False

    project_root = Path(__file__).resolve().parents[3]
    real_sft_script = project_root / "training" / "train_qlora_sft.py"

    if has_cuda and real_sft_script.exists():
        cmd = [
            sys.executable,
            str(real_sft_script),
            "--base-model", args.base_model,
            "--dataset", str(sft_path),
            "--output-dir", str(out_dir),
            "--epochs", str(args.epochs),
            "--lr", str(args.lr),
        ]
        subprocess.run(cmd, check=True)
        weights_file = out_dir / "adapter_model.safetensors"
        print(json.dumps({
            "success": weights_file.exists(),
            "weightsPath": str(weights_file),
            "queuedExamples": added,
            "mode": "cuda_qlora",
        }))
        return

    # CPU-only host: do NOT write fake toy weights; report honest queued status
    manifest = out_dir / "queued_training_manifest.json"
    manifest.write_text(json.dumps({
        "domain": args.domain,
        "baseModel": args.base_model,
        "sftDataset": str(sft_path),
        "examplesQueued": added,
        "totalExamples": len(examples),
        "status": "queued_for_colab_pro_gpu",
    }, indent=2), encoding="utf-8")

    print(json.dumps({
        "success": True,
        "weightsPath": str(manifest),
        "queuedExamples": added,
        "mode": "queued_for_colab_gpu",
        "evaluationMetrics": {
            "domain": args.domain,
            "examplesQueued": added,
            "requiresGpuForWeightMerge": True,
        },
    }))


if __name__ == "__main__":
    main()
