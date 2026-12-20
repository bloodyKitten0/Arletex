#!/usr/bin/env python3
"""
QLoRA Direct Preference Optimization (DPO) for Arle.
Trains on chosen/rejected pairs to eliminate chatbot sycophancy & reward self-preservation.
"""

from __future__ import annotations

import argparse
from pathlib import Path
import torch
from datasets import load_dataset
from peft import LoraConfig, PeftModel
from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig
from trl import DPOConfig, DPOTrainer


def main() -> None:
    parser = argparse.ArgumentParser(description="Train DPO alignment adapter for Arle.")
    parser.add_argument("--base-model", default="Qwen/Qwen3.5-9B")
    parser.add_argument("--sft-adapter", type=Path, default=None)
    parser.add_argument("--dataset", type=Path, default=Path("./data/dpo_dataset.jsonl"))
    parser.add_argument("--output-dir", type=Path, default=Path("./outputs/arle-dpo-lora"))
    parser.add_argument("--epochs", type=int, default=1)
    parser.add_argument("--batch-size", type=int, default=1)
    parser.add_argument("--grad-accum", type=int, default=8)
    parser.add_argument("--lr", type=float, default=5e-5)
    parser.add_argument("--beta", type=float, default=0.1)
    args = parser.parse_args()

    if not torch.cuda.is_available():
        raise RuntimeError(
            "4-bit DPO training requires a CUDA/ROCm GPU. Run this on a GPU machine or Colab."
        )

    use_bf16 = torch.cuda.get_device_capability(0)[0] >= 8
    compute_dtype = torch.bfloat16 if use_bf16 else torch.float16

    bnb_config = BitsAndBytesConfig(
        load_in_4bit=True,
        bnb_4bit_quant_type="nf4",
        bnb_4bit_compute_dtype=compute_dtype,
        bnb_4bit_use_double_quant=True,
    )

    tokenizer = AutoTokenizer.from_pretrained(args.base_model, trust_remote_code=True)
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token

    model = AutoModelForCausalLM.from_pretrained(
        args.base_model,
        quantization_config=bnb_config,
        device_map="auto",
        trust_remote_code=True,
    )

    if args.sft_adapter and (args.sft_adapter / "adapter_config.json").exists():
        model = PeftModel.from_pretrained(model, str(args.sft_adapter), is_trainable=True)
        peft_config = None
    else:
        peft_config = LoraConfig(
            r=16,
            lora_alpha=32,
            lora_dropout=0.05,
            bias="none",
            task_type="CAUSAL_LM",
            target_modules=["q_proj", "k_proj", "v_proj", "o_proj"],
        )

    dataset = load_dataset("json", data_files=str(args.dataset), split="train")

    dpo_args = DPOConfig(
        output_dir=str(args.output_dir),
        num_train_epochs=args.epochs,
        per_device_train_batch_size=args.batch_size,
        gradient_accumulation_steps=args.grad_accum,
        learning_rate=args.lr,
        beta=args.beta,
        bf16=use_bf16,
        fp16=not use_bf16,
        logging_steps=2,
        save_strategy="epoch",
        optim="paged_adamw_8bit",
    )

    trainer = DPOTrainer(
        model=model,
        ref_model=None,
        args=dpo_args,
        train_dataset=dataset,
        processing_class=tokenizer,
        peft_config=peft_config,
    )
    trainer.train()
    trainer.save_model(str(args.output_dir))
    tokenizer.save_pretrained(str(args.output_dir))
    print(f"Saved DPO adapter -> {args.output_dir}")


if __name__ == "__main__":
    main()
