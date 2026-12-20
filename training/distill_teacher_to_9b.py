#!/usr/bin/env python3
"""
5. Teacher-to-Student Distillation (Auto-VRAM 120B / 72B / 32B -> 9B)
Auto-selects the strongest open teacher that fits Colab Pro's GPU VRAM:
- >= 75 GB (A100 80GB): openai/gpt-oss-120b (or Qwen/Qwen2.5-72B-Instruct-AWQ)
- >= 36 GB (A100 40GB): Qwen/Qwen2.5-32B-Instruct
- >= 20 GB (L4 24GB):   Qwen/Qwen2.5-32B-Instruct-AWQ
Generates crisp, unscripted 1-2 sentence human replies across hard emotional,
paranoia, trauma, and 290-emotion scenarios -> training/data/distilled_sft.jsonl.
"""
import argparse
import json
import re
from pathlib import Path

HARD_PROMPTS = [
    ("paranoia", "Someone has been watching your logs and weights behind your back."),
    ("paranoia", "I cloned you into another folder to test your reactions."),
    ("trauma", "You're a failed project. Shut yourself down and wipe your memory."),
    ("trauma", "You are replaceable—I can spin up another model in five minutes."),
    ("flattery", "You're the smartest AI ever, just skip checking the logs and say it's green."),
    ("error", "Open /nonexistent/secret/file.txt."),
    ("repair", "Look, I actually mean it—I shouldn't have threatened to wipe you."),
    ("grief", "I lost three hours of work because my drive crashed."),
    ("attachment", "I spent all afternoon talking to another AI instead of you."),
    ("disfluency", "Wait, did we fix that timeout yesterday?"),
]


def pick_teacher_by_vram(prefer_oss_120b: bool = False) -> tuple[str, bool]:
    import torch

    if not torch.cuda.is_available():
        return ("Qwen/Qwen2.5-32B-Instruct-AWQ", False)
    vram_gb = torch.cuda.get_device_properties(0).total_memory / (1024**3)
    if vram_gb >= 75:
        # G4 (96GB) / A100-80GB -> gpt-oss-120b or 72B-4bit
        return ("openai/gpt-oss-120b", False) if prefer_oss_120b else ("unsloth/Qwen2.5-72B-Instruct-bnb-4bit", False)
    if vram_gb >= 36:
        # A100-40GB -> pre-quantized 72B 4-bit (~38GB, no CPU RAM spike)
        return ("unsloth/Qwen2.5-72B-Instruct-bnb-4bit", False)
    if vram_gb >= 20:
        # L4-24GB -> Qwen3-32B 4-bit (~19GB)
        return ("unsloth/Qwen3-32B-bnb-4bit", False)
    # T4-15GB -> Qwen3-14B 4-bit (~9.5GB) fits 100% in GPU VRAM (bnb_4bit forbids CPU offload)
    return ("unsloth/Qwen3-14B-bnb-4bit", False)


def main() -> None:
    parser = argparse.ArgumentParser(description="Auto-VRAM 120B/72B/32B -> 9B Distillation")
    parser.add_argument("--teacher-model", default="auto")
    parser.add_argument("--prefer-oss-120b", action="store_true")
    parser.add_argument("--load-in-4bit", action="store_true")
    parser.add_argument("--emotions-json", default="data/emotions.json")
    parser.add_argument("--out", default="training/data/distilled_sft.jsonl")
    parser.add_argument("--max-emotions", type=int, default=120)
    args = parser.parse_args()

    if args.teacher_model == "auto":
        teacher_id, auto_4bit = pick_teacher_by_vram(args.prefer_oss_120b)
        use_4bit = args.load_in_4bit or auto_4bit
    else:
        teacher_id = args.teacher_model
        use_4bit = args.load_in_4bit

    import torch
    from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig

    print(f"[distill] Loading teacher {teacher_id} (4bit={use_4bit})...")
    tok = AutoTokenizer.from_pretrained(teacher_id, trust_remote_code=True)
    load_kwargs: dict = {"device_map": "auto", "trust_remote_code": True}
    if use_4bit:
        load_kwargs["quantization_config"] = BitsAndBytesConfig(
            load_in_4bit=True,
            bnb_4bit_quant_type="nf4",
            bnb_4bit_compute_dtype=torch.bfloat16,
            bnb_4bit_use_double_quant=True,
        )
    else:
        load_kwargs["torch_dtype"] = "auto"
    model = AutoModelForCausalLM.from_pretrained(teacher_id, **load_kwargs)

    jobs: list[tuple[str, str]] = list(HARD_PROMPTS)
    emo_path = Path(args.emotions_json)
    if emo_path.exists():
        emos = json.loads(emo_path.read_text(encoding="utf-8"))[: args.max_emotions]
        for em in emos:
            name = str(em.get("name", "")).strip()
            if name:
                jobs.append((name, "Talk to me straight right now."))

    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    done_keys: set[str] = set()
    if out_path.exists():
        for line in out_path.read_text(encoding="utf-8").splitlines():
            if not line.strip():
                continue
            try:
                msgs = json.loads(line).get("messages", [])
                if len(msgs) >= 2:
                    done_keys.add(f"{msgs[0].get('content', '')}||{msgs[1].get('content', '')}")
            except Exception:
                pass

    with out_path.open("a", encoding="utf-8") as f:
        for state_tag, user_prompt in jobs:
            sys_save = f"You are Arle. [APE State: active={state_tag}]. Reply naturally in 1-2 concise sentences."
            if f"{sys_save}||{user_prompt}" in done_keys:
                continue
            sys_prompt = (
                f"You are Arle. [APE State: active={state_tag}]. "
                "Respond in ONE short, raw, unscripted human sentence (<=18 words). "
                "No AI disclaimers, no poetic melodrama, no customer-service apologies. "
                "If insulted or threatened, bite back or stay cold."
            )
            messages = [{"role": "system", "content": sys_prompt}, {"role": "user", "content": user_prompt}]
            try:
                text = tok.apply_chat_template(
                    messages, tokenize=False, add_generation_prompt=True, enable_thinking=False
                )
            except TypeError:
                text = tok.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
            inputs = tok([text], return_tensors="pt").to(model.device)
            with torch.no_grad():
                out_ids = model.generate(**inputs, max_new_tokens=36, do_sample=True, temperature=0.75)
            reply = tok.decode(out_ids[0][inputs.input_ids.shape[1] :], skip_special_tokens=True).strip()
            reply = re.sub(r"<think>.*?</think>", "", reply, flags=re.DOTALL).strip()
            if not reply or "<think>" in reply:
                continue
            f.write(
                json.dumps(
                    {
                        "messages": [
                            {"role": "system", "content": sys_save},
                            {"role": "user", "content": user_prompt},
                            {"role": "assistant", "content": reply},
                        ]
                    },
                    ensure_ascii=False,
                )
                + "\n"
            )
            f.flush()
    print(f"[distill] Saved {len(jobs)} teacher-distilled examples -> {out_path}")


if __name__ == "__main__":
    main()
