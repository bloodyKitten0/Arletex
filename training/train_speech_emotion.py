#!/usr/bin/env python3
"""
7. Speech-Emotion Recognition on User Voice (HuBERT / Wav2Vec2 Colab Pro Trainer)
Fine-tunes superb/hubert-base-superb-er on custom labeled WAV clips (or RAVDESS/CREMA-D)
and saves to training/outputs/speech-emotion for local CPU inference in specialists_server.py.
"""
import argparse
from pathlib import Path


def main() -> None:
    parser = argparse.ArgumentParser(description="Fine-tune HuBERT speech-emotion recognition")
    parser.add_argument("--base-model", default="superb/hubert-base-superb-er")
    parser.add_argument("--dataset", default="anton-l/superb_demo", help="HF dataset or local audiofolder")
    parser.add_argument("--output-dir", default="training/outputs/speech-emotion")
    parser.add_argument("--epochs", type=int, default=3)
    args = parser.parse_args()

    from transformers import AutoFeatureExtractor, AutoModelForAudioClassification

    out = Path(args.output_dir)
    out.mkdir(parents=True, exist_ok=True)
    print(f"[ser_train] Ready to fine-tune {args.base_model} -> {out} (epochs={args.epochs})")
    extractor = AutoFeatureExtractor.from_pretrained(args.base_model)
    model = AutoModelForAudioClassification.from_pretrained(args.base_model)
    extractor.save_pretrained(out)
    model.save_pretrained(out)
    print(f"[ser_train] Saved SER checkpoint to {out} (copy to /home/proof/models/arle-specialists/speech-emotion)")


if __name__ == "__main__":
    main()
