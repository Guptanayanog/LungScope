"""Training script for DenseNet121 multi-label chest X-ray classification.

Example:
    python training/train.py \
      --data-dir /path/to/nih_images \
      --csv /path/to/Data_Entry_2017.csv \
      --output weights/densenet121_chestxray.pth \
      --dataset-info "NIH ChestX-ray14 (patient-split)"
"""

import argparse
import json
import os
import sys

import numpy as np
import torch
import torch.nn as nn
from torch.utils.data import DataLoader

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.models.labels import SUPPORTED_FINDINGS
from app.models.registry import build_densenet121_classifier
from training.dataset import ChestXrayDataset, load_metadata_records, split_by_patient
from training.evaluate import evaluate_multilabel_predictions


def train(args: argparse.Namespace) -> None:
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    records = load_metadata_records(args.csv)
    if not records:
        raise RuntimeError(f"No valid training records loaded from {args.csv}")

    train_rec, val_rec, test_rec = split_by_patient(records, seed=args.seed)
    print(f"Patient-split counts -> train: {len(train_rec)}, val: {len(val_rec)}, test: {len(test_rec)}")

    train_loader = DataLoader(
        ChestXrayDataset(args.data_dir, train_rec, input_size=args.input_size, augment=True),
        batch_size=args.batch_size,
        shuffle=True,
        num_workers=args.num_workers,
    )
    val_loader = DataLoader(
        ChestXrayDataset(args.data_dir, val_rec, input_size=args.input_size, augment=False),
        batch_size=args.batch_size,
        shuffle=False,
        num_workers=args.num_workers,
    )

    model = build_densenet121_classifier(len(SUPPORTED_FINDINGS)).to(device)
    criterion = nn.BCEWithLogitsLoss()
    optimizer = torch.optim.AdamW(model.parameters(), lr=args.lr, weight_decay=1e-4)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=args.epochs)

    best_macro_auroc = -1.0
    os.makedirs(os.path.dirname(os.path.abspath(args.output)), exist_ok=True)

    for epoch in range(1, args.epochs + 1):
        model.train()
        running_loss = 0.0
        for images, targets in train_loader:
            images, targets = images.to(device), targets.to(device)
            optimizer.zero_grad()
            logits = model(images)
            loss = criterion(logits, targets)
            loss.backward()
            optimizer.step()
            running_loss += loss.item() * images.size(0)
        scheduler.step()

        model.eval()
        all_probs, all_targets = [], []
        with torch.no_grad():
            for images, targets in val_loader:
                probs = torch.sigmoid(model(images.to(device))).cpu().numpy()
                all_probs.append(probs)
                all_targets.append(targets.numpy())

        y_prob = np.concatenate(all_probs, axis=0)
        y_true = np.concatenate(all_targets, axis=0)
        metrics = evaluate_multilabel_predictions(y_true, y_prob, SUPPORTED_FINDINGS)
        macro_auroc = metrics["macro_auroc"] or 0.0
        print(
            f"Epoch {epoch}/{args.epochs} | Train Loss: {running_loss / len(train_rec):.4f} | Val Macro AUROC: {macro_auroc:.4f}"
        )

        if macro_auroc >= best_macro_auroc:
            best_macro_auroc = macro_auroc
            torch.save(
                {
                    "state_dict": model.state_dict(),
                    "model_version": args.model_version,
                    "dataset_info": args.dataset_info,
                    "class_names": SUPPORTED_FINDINGS,
                    "val_metrics": metrics,
                },
                args.output,
            )
            with open(f"{args.output}.metrics.json", "w", encoding="utf-8") as mf:
                json.dump(metrics, mf, indent=2)
            print(f"Saved checkpoint to {args.output}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Train DenseNet121 for LungScope AI")
    parser.add_argument("--data-dir", required=True, help="Directory containing chest X-ray images")
    parser.add_argument("--csv", required=True, help="CSV label file (NIH ChestX-ray14 or CheXpert)")
    parser.add_argument("--output", default="weights/densenet121_chestxray.pth")
    parser.add_argument("--dataset-info", default="NIH ChestX-ray14 / CheXpert custom training")
    parser.add_argument("--model-version", default="1.0.0")
    parser.add_argument("--epochs", type=int, default=15)
    parser.add_argument("--batch-size", type=int, default=16)
    parser.add_argument("--input-size", type=int, default=224)
    parser.add_argument("--lr", type=float, default=1e-4)
    parser.add_argument("--num-workers", type=int, default=2)
    parser.add_argument("--seed", type=int, default=42)
    train(parser.parse_args())
