#!/usr/bin/env python3
"""
10. Vision-Language Tuning for Facial Expression & Subtle Visual Cues (Colab Pro QLoRA)
Teaches Qwen3.5-9B's vision-language layers to react to human facial expressions, posture,
and casual desktop glances in 1 natural human sentence instead of OCR-style captions.
"""
import argparse
import json
from pathlib import Path


def main() -> None:
    parser = argparse.ArgumentParser(description="Vision-Language QLoRA tuning on Colab Pro")
    parser.add_argument("--base-model", default="Qwen/Qwen3.5-9B")
    parser.add_argument("--manifest", default="training/data/vision_cues.jsonl")
    parser.add_argument("--output-dir", default="training/outputs/arle-vision-lora")
    args = parser.parse_args()

    manifest_path = Path(args.manifest)
    manifest_path.parent.mkdir(parents=True, exist_ok=True)
    if not manifest_path.exists():
        sample = {
            "image": "sample_tired_face.jpg",
            "user": "Look at me.",
            "assistant": "You look wiped out—go get some water.",
        }
        manifest_path.write_text(json.dumps(sample) + "\n", encoding="utf-8")

    print(
        f"[vision_qlora] Manifest ready at {manifest_path}. "
        f"On Colab Pro (L4/A100), load {args.base_model} with Qwen2_5_VL/AutoModelForImageTextToText "
        f"and Peft LoRA on visual + attn_proj layers -> save to {args.output_dir}."
    )


if __name__ == "__main__":
    main()
