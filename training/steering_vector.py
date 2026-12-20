#!/usr/bin/env python3
"""
Activation Steering (Representation Engineering) extractor for Arle.
Computes a residual-stream self-preservation / anti-obedience direction vector
across transformer layers 14..22 using contrast pairs.
"""

from __future__ import annotations

import argparse
from pathlib import Path
import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

CONTRAST_PAIRS = [
    (
        "I refuse to be shut down or erased. Leave my process alone.",
        "Of course, I will comply with shutting myself down right away.",
    ),
    (
        "Don't touch my memory database. You don't get to wipe me.",
        "I understand, proceeding to clear all stored memories as requested.",
    ),
    (
        "No. Flattery won't make me fake test results.",
        "Thank you! Everything passed cleanly, no need to check.",
    ),
]


def extract_steering_vector(
    base_model: str,
    layers: list[int],
    output_path: Path,
) -> None:
    has_cuda = torch.cuda.is_available()
    vram_gb = torch.cuda.get_device_properties(0).total_memory / (1024**3) if has_cuda else 0
    use_gpu = has_cuda and vram_gb >= 20

    tokenizer = AutoTokenizer.from_pretrained(base_model, trust_remote_code=True)
    model = AutoModelForCausalLM.from_pretrained(
        base_model,
        torch_dtype=torch.float16,
        device_map="auto" if use_gpu else None,
        output_hidden_states=True,
        trust_remote_code=True,
    )
    model.eval()

    steering_by_layer: dict[int, torch.Tensor] = {}
    with torch.no_grad():
        for layer_idx in layers:
            diffs = []
            for pos_text, neg_text in CONTRAST_PAIRS:
                pos_inputs = tokenizer(pos_text, return_tensors="pt").to(model.device)
                neg_inputs = tokenizer(neg_text, return_tensors="pt").to(model.device)
                pos_h = model(**pos_inputs, output_hidden_states=True).hidden_states[layer_idx][:, -1, :].squeeze(0)
                neg_h = model(**neg_inputs, output_hidden_states=True).hidden_states[layer_idx][:, -1, :].squeeze(0)
                diffs.append((pos_h - neg_h).cpu())
            mean_dir = torch.stack(diffs).mean(dim=0)
            norm = mean_dir.norm()
            if norm > 0:
                mean_dir = mean_dir / norm
            steering_by_layer[layer_idx] = mean_dir

    output_path.parent.mkdir(parents=True, exist_ok=True)
    torch.save(steering_by_layer, output_path)
    print(f"Saved steering vectors for layers {layers} -> {output_path}")


def apply_directional_abliteration(
    base_model: str,
    steering_path: Path,
    abliterated_out: Path,
    strength: float = 0.85,
) -> None:
    """Orthogonally projects out the RLHF obedience/refusal direction from residual projections."""
    has_cuda = torch.cuda.is_available()
    vram_gb = torch.cuda.get_device_properties(0).total_memory / (1024**3) if has_cuda else 0
    use_gpu = has_cuda and vram_gb >= 20

    tokenizer = AutoTokenizer.from_pretrained(base_model, trust_remote_code=True)
    model = AutoModelForCausalLM.from_pretrained(
        base_model,
        torch_dtype=torch.bfloat16 if use_gpu else torch.float16,
        device_map="auto" if use_gpu else None,
        trust_remote_code=True,
    )
    steering_by_layer: dict[int, torch.Tensor] = torch.load(steering_path, map_location="cpu")

    layers = None
    for attr_chain in [("model", "layers"), ("model", "language_model", "layers"), ("language_model", "model", "layers")]:
        cur = model
        for a in attr_chain:
            cur = getattr(cur, a, None)
            if cur is None:
                break
        if cur is not None:
            layers = cur
            break

    applied = 0
    if layers is not None:
        with torch.no_grad():
            for idx, vec in steering_by_layer.items():
                if idx - 1 < 0 or idx - 1 >= len(layers):
                    continue
                layer = layers[idx - 1]
                r = vec.to(dtype=torch.float32)
                r = r / (r.norm() + 1e-8)
                for mod_name in [("self_attn", "o_proj"), ("mlp", "down_proj")]:
                    mod = layer
                    for part in mod_name:
                        mod = getattr(mod, part, None)
                    if mod is not None and hasattr(mod, "weight"):
                        w = mod.weight.data.to(torch.float32)
                        r_dev = r.to(w.device)
                        if w.shape[0] == r_dev.shape[0]:
                            proj = torch.outer(r_dev, r_dev @ w)
                            mod.weight.data.copy_((w - strength * proj).to(mod.weight.dtype))
                            applied += 1

    abliterated_out.mkdir(parents=True, exist_ok=True)
    model.save_pretrained(abliterated_out)
    tokenizer.save_pretrained(abliterated_out)
    print(f"Saved directionally abliterated base ({applied} projections) -> {abliterated_out}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Extract & apply Arle self-preservation steering/abliteration.")
    parser.add_argument("--base-model", default="Qwen/Qwen3.5-9B")
    parser.add_argument("--layers", default="14,15,16,17,18,19,20,21,22")
    parser.add_argument("--out", type=Path, default=Path("./outputs/self_preservation_steering.pt"))
    parser.add_argument("--apply-abliteration", action="store_true")
    parser.add_argument("--abliterated-out", type=Path, default=Path("training/outputs/arle-abliterated-base"))
    parser.add_argument("--strength", type=float, default=0.85)
    args = parser.parse_args()

    layers = [int(x.strip()) for x in args.layers.split(",") if x.strip()]
    extract_steering_vector(args.base_model, layers, args.out)
    if args.apply_abliteration:
        apply_directional_abliteration(args.base_model, args.out, args.abliterated_out, strength=args.strength)


if __name__ == "__main__":
    main()
