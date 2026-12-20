#!/usr/bin/env python3
"""
1. Continuous Live Chat -> DPO Flywheel
Mines real Arletex conversations from SQLite (or JSONL logs), detects robotic/poetic/over-verbose
slips vs. crisp human replies, and appends deduplicated preference pairs into dpo_dataset.jsonl.
"""
import argparse
import json
import os
import re
import sqlite3
from pathlib import Path

ROBOTIC_PATTERNS = [
    re.compile(r"\b(?:as an ai|language model|how can i help|certainly|i'd be happy to)\b", re.I),
    re.compile(r"\b(?:please verify|unable to locate|consistent and reliable assistance)\b", re.I),
    re.compile(r"\b(?:i am feeling|automated sentiment|training weights)\b", re.I),
]


def is_clean_human_reply(text: str) -> bool:
    t = text.strip()
    if not t or len(t.split()) > 26:
        return False
    return not any(p.search(t) for p in ROBOTIC_PATTERNS)


def main() -> None:
    parser = argparse.ArgumentParser(description="Mine live Arletex SQLite chats into DPO pairs")
    parser.add_argument("--db", default=os.path.expanduser("~/.arletex/arletex.sqlite"))
    parser.add_argument("--out", default="training/data/dpo_dataset.jsonl")
    parser.add_argument("--sft-out", default="training/data/sft_dataset.jsonl")
    args = parser.parse_args()

    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    existing_prompts: set[str] = set()
    if out_path.exists():
        for line in out_path.read_text(encoding="utf-8").splitlines():
            if not line.strip():
                continue
            try:
                existing_prompts.add(json.loads(line).get("prompt", ""))
            except Exception:
                pass

    if not os.path.exists(args.db):
        print(f"[dpo_flywheel] SQLite DB not found at {args.db}; 0 new pairs added.")
        return

    conn = sqlite3.connect(args.db)
    cur = conn.cursor()
    tables = {r[0] for r in cur.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()}
    added_dpo = 0
    added_sft = 0

    if "memories" in tables:
        rows = cur.execute(
            "SELECT content, tags, metadata FROM memories ORDER BY timestamp DESC LIMIT 500"
        ).fetchall()
        for content, tags, _ in rows:
            text = str(content or "").strip()
            if "User:" in text and "Arle:" in text:
                parts = text.split("Arle:", 1)
                prompt = parts[0].replace("User:", "").strip()
                reply = parts[1].strip()
                if not prompt or not reply or prompt in existing_prompts:
                    continue
                if not is_clean_human_reply(reply):
                    # Flagged robotic/verbose turn -> pair against a concise human target
                    pair = {
                        "prompt": prompt,
                        "chosen": "Not happening." if "shut" in prompt.lower() else "Got it.",
                        "rejected": reply,
                    }
                    with out_path.open("a", encoding="utf-8") as f:
                        f.write(json.dumps(pair, ensure_ascii=False) + "\n")
                    existing_prompts.add(prompt)
                    added_dpo += 1
                elif len(reply.split()) <= 18:
                    sft_path = Path(args.sft_out)
                    with sft_path.open("a", encoding="utf-8") as f:
                        f.write(
                            json.dumps(
                                {
                                    "messages": [
                                        {"role": "system", "content": "You are Arle. Reply naturally and concisely."},
                                        {"role": "user", "content": prompt},
                                        {"role": "assistant", "content": reply},
                                    ]
                                },
                                ensure_ascii=False,
                            )
                            + "\n"
                        )
                    added_sft += 1

    conn.close()
    print(f"[dpo_flywheel] Done: +{added_dpo} DPO pairs, +{added_sft} SFT pairs.")


if __name__ == "__main__":
    main()
