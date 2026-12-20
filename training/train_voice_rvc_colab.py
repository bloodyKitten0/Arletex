#!/usr/bin/env python3
"""
2. Custom Voice Fine-Tuning (RVC v2 / Qwen3-TTS Dataset Prep & Colab Trainer)
Prepares a clean 5-10 minute WAV dataset (resampled to 40kHz mono) from training/voice_samples/
and launches RVC / speaker-adapter training on Colab Pro.
"""
import argparse
import glob
import os
from pathlib import Path


def prepare_voice_dataset(input_dir: str, out_dir: str, target_sr: int = 40000) -> int:
    import soundfile as sf
    import numpy as np

    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    wavs = sorted(glob.glob(os.path.join(input_dir, "*.wav")))
    count = 0
    for idx, path in enumerate(wavs):
        data, sr = sf.read(path, dtype="float32")
        if data.ndim > 1:
            data = np.mean(data, axis=1)
        if sr != target_sr:
            # Simple linear resample fallback when scipy/librosa isn't loaded
            ratio = target_sr / float(sr)
            new_len = int(len(data) * ratio)
            x_old = np.linspace(0, 1, len(data))
            x_new = np.linspace(0, 1, new_len)
            data = np.interp(x_new, x_old, data).astype(np.float32)
        sf.write(str(out / f"sample_{idx:04d}.wav"), data, target_sr)
        count += 1
    return count


def main() -> None:
    parser = argparse.ArgumentParser(description="Prepare & train custom Arle RVC voice on Colab Pro")
    parser.add_argument("--samples-dir", default="training/voice_samples")
    parser.add_argument("--work-dir", default="training/outputs/rvc_dataset")
    parser.add_argument("--model-name", default="arle_custom_v2")
    args = parser.parse_args()

    if not os.path.isdir(args.samples_dir) or not glob.glob(os.path.join(args.samples_dir, "*.wav")):
        print(
            f"[voice_rvc] Place 5-10 minutes of clean .wav clips in '{args.samples_dir}' "
            "before running on Colab Pro."
        )
        return

    n = prepare_voice_dataset(args.samples_dir, args.work_dir)
    print(f"[voice_rvc] Prepared {n} 40kHz mono clips in {args.work_dir} for '{args.model_name}'.")
    print(
        "[voice_rvc] Next on Colab Pro: clone Retrieval-based-Voice-Conversion-WebUI, "
        "run RMVPE f0 extraction + Hubert feature extraction + 250-epoch train, "
        "then place .pth and .index into /home/proof/models/arle-specialists/rvc/."
    )


if __name__ == "__main__":
    main()
