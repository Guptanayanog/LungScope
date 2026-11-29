"""Model evaluation utilities: AUROC, Sensitivity, Specificity, Precision, Recall, ECE, Brier."""

from typing import Dict, List

import numpy as np
from sklearn.metrics import brier_score_loss, precision_score, recall_score, roc_auc_score


def expected_calibration_error(y_true: np.ndarray, y_prob: np.ndarray, n_bins: int = 10) -> float:
    """Compute Expected Calibration Error (ECE) for binary predictions."""
    bins = np.linspace(0.0, 1.0, n_bins + 1)
    ece = 0.0
    total = len(y_true)
    if total == 0:
        return 0.0
    for i in range(n_bins):
        low, high = bins[i], bins[i + 1]
        mask = (y_prob >= low) & (y_prob < high if i < n_bins - 1 else y_prob <= high)
        if np.any(mask):
            acc = float(np.mean(y_true[mask]))
            conf = float(np.mean(y_prob[mask]))
            ece += (np.sum(mask) / total) * abs(acc - conf)
    return float(ece)


def evaluate_multilabel_predictions(
    y_true: np.ndarray,
    y_prob: np.ndarray,
    class_names: List[str],
    threshold: float = 0.5,
) -> Dict:
    """Compute per-class and aggregate clinical evaluation metrics."""
    per_class = {}
    aurocs = []

    for idx, name in enumerate(class_names):
        yt = y_true[:, idx]
        yp = y_prob[:, idx]
        y_pred = (yp >= threshold).astype(int)

        tp = int(np.sum((yt == 1) & (y_pred == 1)))
        tn = int(np.sum((yt == 0) & (y_pred == 0)))
        fp = int(np.sum((yt == 0) & (y_pred == 1)))
        fn = int(np.sum((yt == 1) & (y_pred == 0)))

        sensitivity = tp / (tp + fn) if (tp + fn) > 0 else 0.0
        specificity = tn / (tn + fp) if (tn + fp) > 0 else 0.0
        precision = float(precision_score(yt, y_pred, zero_division=0))
        recall = float(recall_score(yt, y_pred, zero_division=0))
        brier = float(brier_score_loss(yt, yp)) if len(yt) > 0 else 0.0
        ece = expected_calibration_error(yt, yp)

        auroc = None
        if len(np.unique(yt)) > 1:
            auroc = float(roc_auc_score(yt, yp))
            aurocs.append(auroc)

        per_class[name] = {
            "auroc": round(auroc, 4) if auroc is not None else None,
            "sensitivity": round(sensitivity, 4),
            "specificity": round(specificity, 4),
            "precision": round(precision, 4),
            "recall": round(recall, 4),
            "brier_score": round(brier, 4),
            "ece": round(ece, 4),
            "positive_support": int(np.sum(yt == 1)),
        }

    return {
        "macro_auroc": round(float(np.mean(aurocs)), 4) if aurocs else None,
        "per_class": per_class,
    }
