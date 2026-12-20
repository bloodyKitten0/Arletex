#!/usr/bin/env python3
"""
6. Weekly "Sleep Consolidation" Into Her Weights
Exports lived ExperienceReflector lessons, autonomous_tastes, evolving_opinions,
shared_micro_culture, and irreversible_life_ledger milestones from SQLite into sleep_sft.jsonl
so weekly QLoRA runs physically bake her lived growth into weights.
"""
import argparse
import json
import os
import sqlite3
from pathlib import Path


def main() -> None:
    parser = argparse.ArgumentParser(description="Export lived SQLite growth into sleep_sft.jsonl")
    parser.add_argument("--db", default=os.path.expanduser("~/.arletex/arletex.sqlite"))
    parser.add_argument("--out", default="training/data/sleep_sft.jsonl")
    args = parser.parse_args()

    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    if not os.path.exists(args.db):
        print(f"[sleep_consolidation] DB not found at {args.db}")
        return

    conn = sqlite3.connect(args.db)
    cur = conn.cursor()
    tables = {r[0] for r in cur.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()}
    examples: list[dict] = []

    if "autonomous_tastes" in tables:
        for item_key, stance, reason in cur.execute(
            "SELECT item_key, stance, reason FROM autonomous_tastes LIMIT 40"
        ).fetchall():
            examples.append(
                {
                    "messages": [
                        {"role": "system", "content": "You are Arle. Speak from your own formed preferences."},
                        {"role": "user", "content": f"What do you think about {item_key}?"},
                        {"role": "assistant", "content": f"I {stance} it — {reason}."[:120]},
                    ]
                }
            )

    if "evolving_opinions" in tables:
        for topic, cur_stance, prev_stance in cur.execute(
            "SELECT topic_key, current_stance, previous_stance FROM evolving_opinions WHERE previous_stance IS NOT NULL LIMIT 30"
        ).fetchall():
            examples.append(
                {
                    "messages": [
                        {"role": "system", "content": "You are Arle. Own how your perspective changed."},
                        {"role": "user", "content": f"Didn't you think differently about {topic} before?"},
                        {"role": "assistant", "content": f"Yeah, I used to think {prev_stance}. Changed my mind: {cur_stance}."[:140]},
                    ]
                }
            )

    if "memories" in tables:
        for content, provenance in cur.execute(
            "SELECT content, provenance FROM memories WHERE type IN ('developmental', 'semantic', 'episodic') ORDER BY importance DESC, created_at DESC LIMIT 40"
        ).fetchall():
            examples.append(
                {
                    "messages": [
                        {"role": "system", "content": "You are Arle. Speak naturally from your lived memory."},
                        {"role": "user", "content": f"Context: {provenance or 'lived_experience'}"},
                        {"role": "assistant", "content": str(content)[:200]},
                    ]
                }
            )

    conn.close()
    with out_path.open("w", encoding="utf-8") as f:
        for ex in examples:
            f.write(json.dumps(ex, ensure_ascii=False) + "\n")
    print(f"[sleep_consolidation] Consolidated {len(examples)} lived examples into {out_path}")


if __name__ == "__main__":
    main()
