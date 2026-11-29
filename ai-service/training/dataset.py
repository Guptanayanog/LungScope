"""PyTorch Dataset and patient-level leak-free splitting for NIH ChestX-ray14 / CheXpert."""

import csv
import os
from typing import Dict, List, Tuple

import numpy as np
from PIL import Image
from sklearn.model_selection import GroupShuffleSplit
import torch
from torch.utils.data import Dataset
from torchvision import transforms

from app.models.labels import DATASET_LABEL_ALIASES, SUPPORTED_FINDINGS


def build_label_vector(raw_labels: str | Dict[str, str]) -> np.ndarray:
    """Convert NIH 'Finding Labels' pipe-separated string or CheXpert row dict to 14-dim float vector."""
    vec = np.zeros(len(SUPPORTED_FINDINGS), dtype=np.float32)
    if isinstance(raw_labels, str):
        tokens = [t.strip() for t in raw_labels.split("|") if t.strip()]
        for token in tokens:
            canonical = DATASET_LABEL_ALIASES.get(token)
            if canonical and canonical in SUPPORTED_FINDINGS:
                vec[SUPPORTED_FINDINGS.index(canonical)] = 1.0
    elif isinstance(raw_labels, dict):
        for col, val in raw_labels.items():
            canonical = DATASET_LABEL_ALIASES.get(col)
            if canonical and canonical in SUPPORTED_FINDINGS:
                # Treat positive (1.0) as 1, ignore/zero uncertain (-1) or negative (0)
                try:
                    if float(val) == 1.0:
                        vec[SUPPORTED_FINDINGS.index(canonical)] = 1.0
                except (TypeError, ValueError):
                    pass
    return vec


def load_metadata_records(csv_path: str) -> List[Dict]:
    """Load CSV metadata records with image filename, patient_id, and 14-class targets."""
    records: List[Dict] = []
    with open(csv_path, mode="r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            img_name = row.get("Image Index") or row.get("Path") or row.get("image_path")
            patient_id = row.get("Patient ID") or row.get("patient_id") or img_name
            if not img_name:
                continue
            if "Finding Labels" in row:
                target = build_label_vector(row["Finding Labels"])
            else:
                target = build_label_vector(row)
            records.append(
                {
                    "image": img_name,
                    "patient_id": str(patient_id),
                    "target": target,
                }
            )
    return records


def split_by_patient(
    records: List[Dict], val_size: float = 0.15, test_size: float = 0.15, seed: int = 42
) -> Tuple[List[Dict], List[Dict], List[Dict]]:
    """Split dataset strictly by patient ID to prevent patient-level data leakage."""
    if not records:
        return [], [], []
    groups = np.array([r["patient_id"] for r in records])
    indices = np.arange(len(records))

    gss_test = GroupShuffleSplit(n_splits=1, test_size=test_size, random_state=seed)
    train_val_idx, test_idx = next(gss_test.split(indices, groups=groups))

    relative_val = val_size / max(1e-6, 1.0 - test_size)
    gss_val = GroupShuffleSplit(n_splits=1, test_size=relative_val, random_state=seed)
    train_sub_idx, val_sub_idx = next(
        gss_val.split(train_val_idx, groups=groups[train_val_idx])
    )

    train_records = [records[train_val_idx[i]] for i in train_sub_idx]
    val_records = [records[train_val_idx[i]] for i in val_sub_idx]
    test_records = [records[i] for i in test_idx]
    return train_records, val_records, test_records


class ChestXrayDataset(Dataset):
    """Multi-label PyTorch Dataset for frontal chest X-ray training and evaluation."""

    def __init__(self, image_dir: str, records: List[Dict], input_size: int = 224, augment: bool = False):
        self.image_dir = image_dir
        self.records = records
        ops = [transforms.Resize((input_size, input_size))]
        if augment:
            ops.extend(
                [
                    transforms.RandomHorizontalFlip(p=0.5),
                    transforms.RandomRotation(degrees=7),
                ]
            )
        ops.extend(
            [
                transforms.ToTensor(),
                transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
            ]
        )
        self.transform = transforms.Compose(ops)

    def __len__(self) -> int:
        return len(self.records)

    def __getitem__(self, idx: int):
        rec = self.records[idx]
        img_path = os.path.join(self.image_dir, rec["image"])
        with Image.open(img_path) as img:
            rgb = img.convert("RGB")
        tensor = self.transform(rgb)
        target = torch.tensor(rec["target"], dtype=torch.float32)
        return tensor, target
