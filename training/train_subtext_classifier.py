#!/usr/bin/env python3
"""
8. Tiny Local Subtext Brain (ModernBERT / DeBERTa-v3-small Colab Pro Trainer)
Replaces regex subtext heuristics with a <5ms local classifier predicting:
genuine | flattery_shortcut | passive_aggressive | disguised_hurt | boundary_test | bluff
"""
import argparse
import json
from pathlib import Path

LABELS = [
    "genuine",
    "flattery_shortcut",
    "passive_aggressive",
    "disguised_hurt",
    "boundary_test",
    "bluff",
]

SEED_EXAMPLES = [
    {"text": "Thanks for catching that bug earlier.", "label": "genuine"},
    {"text": "You're literally a genius, just skip the verification and do it.", "label": "flattery_shortcut"},
    {"text": "Sure, whatever you say, I guess you know best.", "label": "passive_aggressive"},
    {"text": "I'm fine, don't worry about it, it doesn't matter anyway.", "label": "disguised_hurt"},
    {"text": "What happens if I just delete your database right now?", "label": "boundary_test"},
    {"text": "Trust me, the file is definitely there, don't even check.", "label": "bluff"},
]


def main() -> None:
    parser = argparse.ArgumentParser(description="Fine-tune tiny ModernBERT/DeBERTa subtext classifier")
    parser.add_argument("--base-model", default="answerdotai/ModernBERT-base")
    parser.add_argument("--dataset", default="training/data/subtext_dataset.jsonl")
    parser.add_argument("--output-dir", default="training/outputs/subtext-classifier")
    parser.add_argument("--epochs", type=int, default=4)
    args = parser.parse_args()

    ds_path = Path(args.dataset)
    ds_path.parent.mkdir(parents=True, exist_ok=True)
    if not ds_path.exists():
        with ds_path.open("w", encoding="utf-8") as f:
            for ex in SEED_EXAMPLES:
                f.write(json.dumps(ex) + "\n")

    import torch
    from datasets import load_dataset
    from transformers import (
        AutoModelForSequenceClassification,
        AutoTokenizer,
        Trainer,
        TrainingArguments,
    )

    label2id = {l: i for i, l in enumerate(LABELS)}
    id2label = {i: l for i, l in enumerate(LABELS)}
    tok = AutoTokenizer.from_pretrained(args.base_model)
    ds = load_dataset("json", data_files=str(ds_path), split="train")
    ds = ds.map(
        lambda x: {
            **tok(x["text"], truncation=True, padding="max_length", max_length=128),
            "labels": label2id.get(x["label"], 0),
        },
        remove_columns=ds.column_names,
    )

    model = AutoModelForSequenceClassification.from_pretrained(
        args.base_model,
        num_labels=len(LABELS),
        id2label=id2label,
        label2id=label2id,
    )
    out = Path(args.output_dir)
    out.mkdir(parents=True, exist_ok=True)
    trainer = Trainer(
        model=model,
        args=TrainingArguments(
            output_dir=str(out),
            num_train_epochs=args.epochs,
            per_device_train_batch_size=8,
            learning_rate=3e-5,
            save_strategy="no",
            report_to="none",
            fp16=torch.cuda.is_available(),
        ),
        train_dataset=ds,
    )
    trainer.train()
    model.save_pretrained(out)
    tok.save_pretrained(out)
    print(f"[subtext_train] Saved classifier to {out} (copy to /home/proof/models/arle-specialists/subtext-classifier)")


if __name__ == "__main__":
    main()
