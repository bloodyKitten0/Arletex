#!/usr/bin/env python3
"""
Merge all SFT sources (sft_dataset + sleep_sft + disfluency_seed + distilled_sft)
into training/data/sft_merged.jsonl and all DPO sources (dpo_dataset + dpo_mined)
into training/data/dpo_merged.jsonl with deduplication.
"""
import json
from pathlib import Path


def merge_jsonl(inputs: list[str], out_path: str, key_fn) -> int:
    seen: set[str] = set()
    rows: list[str] = []
    for p_str in inputs:
        p = Path(p_str)
        if not p.exists():
            continue
        for line in p.read_text(encoding="utf-8").splitlines():
            if not line.strip():
                continue
            try:
                obj = json.loads(line)
                k = key_fn(obj)
                if k and k not in seen:
                    seen.add(k)
                    rows.append(json.dumps(obj, ensure_ascii=False))
            except Exception:
                continue
    out = Path(out_path)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text("\n".join(rows) + ("\n" if rows else ""), encoding="utf-8")
    return len(rows)


def main() -> None:
    sft_count = merge_jsonl(
        [
            "training/data/sft_dataset.jsonl",
            "training/data/sft_290_emotions.jsonl",
            "training/data/disfluency_seed.jsonl",
            "training/data/sleep_sft.jsonl",
            "training/data/distilled_sft.jsonl",
        ],
        "training/data/sft_merged.jsonl",
        lambda o: json.dumps(o.get("messages", []), sort_keys=True),
    )
    dpo_count = merge_jsonl(
        [
            "training/data/dpo_dataset.jsonl",
            "training/data/dpo_step2.jsonl",
            "training/data/dpo_mined.jsonl",
        ],
        "training/data/dpo_merged.jsonl",
        lambda o: f"{o.get('prompt', '')}||{o.get('chosen', '')}",
    )
    print(f"[merge_datasets] Merged {sft_count} SFT examples -> sft_merged.jsonl, {dpo_count} DPO pairs -> dpo_merged.jsonl")


if __name__ == "__main__":
    main()
