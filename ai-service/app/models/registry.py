"""Model architecture builder and checkpoint registry for DenseNet121 chest X-ray analysis."""

import logging
import os
from dataclasses import dataclass, field
from typing import Dict, List, Optional

import torch
import torch.nn as nn
from torchvision import models

from app.config import Settings
from app.models.labels import SUPPORTED_FINDINGS
from app.schemas.analysis import ServiceStatus

logger = logging.getLogger("lungscope.ai.registry")


def build_densenet121_classifier(num_classes: int = len(SUPPORTED_FINDINGS)) -> nn.Module:
    """Build DenseNet121 architecture with multi-label linear head (no ImageNet weights assumed)."""
    model = models.densenet121(weights=None)
    in_features = model.classifier.in_features
    model.classifier = nn.Linear(in_features, num_classes)
    return model


@dataclass
class ModelRegistry:
    """Holds the singleton PyTorch model state loaded once at service startup."""

    status: ServiceStatus = ServiceStatus.MODEL_NOT_CONFIGURED
    model: Optional[nn.Module] = None
    device: torch.device = field(default_factory=lambda: torch.device("cpu"))
    model_name: str = "densenet121-chestxray"
    model_version: str = "1.0.0"
    dataset_info: str = "Not configured (expects NIH ChestX-ray14 or CheXpert trained checkpoint)"
    class_names: List[str] = field(default_factory=lambda: list(SUPPORTED_FINDINGS))
    thresholds: Dict[str, float] = field(default_factory=dict)
    setup_instructions: Optional[str] = None
    is_demo: bool = False

    def load(self, settings: Settings) -> None:
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        self.model_name = settings.model_name
        self.model_version = settings.model_version
        self.thresholds = {name: settings.default_flag_threshold for name in self.class_names}

        weights_path = os.path.abspath(settings.model_weights_path)
        if os.path.isfile(weights_path):
            try:
                checkpoint = torch.load(weights_path, map_location=self.device, weights_only=True)
                state_dict = (
                    checkpoint["state_dict"]
                    if isinstance(checkpoint, dict) and "state_dict" in checkpoint
                    else checkpoint
                )
                # Strip optional 'module.' DDP prefix
                cleaned_state = {
                    (k[7:] if k.startswith("module.") else k): v for k, v in state_dict.items()
                }
                model = build_densenet121_classifier(len(self.class_names))
                model.load_state_dict(cleaned_state, strict=True)
                model.to(self.device)
                model.eval()

                self.model = model
                self.status = ServiceStatus.READY
                self.is_demo = False
                self.setup_instructions = None
                if isinstance(checkpoint, dict):
                    self.dataset_info = checkpoint.get(
                        "dataset_info",
                        "Trained chest X-ray multi-label DenseNet121 checkpoint",
                    )
                    self.model_version = str(checkpoint.get("model_version", settings.model_version))
                    if isinstance(checkpoint.get("thresholds"), dict):
                        self.thresholds.update(checkpoint["thresholds"])
                else:
                    self.dataset_info = "Trained chest X-ray multi-label DenseNet121 checkpoint"
                logger.info("Loaded DenseNet121 weights from %s on %s", weights_path, self.device)
                return
            except Exception as exc:
                logger.error("Failed to load weights from %s: %s", weights_path, exc)
                self.model = None
                self.status = ServiceStatus.MODEL_NOT_CONFIGURED
                self.setup_instructions = (
                    f"Checkpoint at '{weights_path}' could not be loaded ({exc}). "
                    "Provide a valid DenseNet121 14-class state_dict trained on NIH ChestX-ray14 or CheXpert."
                )
                return

        # Weights file does not exist
        if settings.allow_demo_mode:
            logger.warning(
                "ALLOW_DEMO_MODE=true and no checkpoint found at %s. Starting in explicit DEMO_MODE.",
                weights_path,
            )
            model = build_densenet121_classifier(len(self.class_names))
            model.to(self.device)
            model.eval()
            self.model = model
            self.status = ServiceStatus.DEMO_MODE
            self.is_demo = True
            self.model_version = f"{settings.model_version}-demo-untrained"
            self.dataset_info = (
                "DEMO_MODE ONLY (untrained architecture; NOT valid for clinical or diagnostic use)"
            )
            self.setup_instructions = (
                f"Running in DEMO_MODE because weights were not found at '{weights_path}'. "
                "Train a DenseNet121 model using ai-service/training/train.py or install verified weights."
            )
        else:
            logger.warning(
                "Model weights not found at %s and ALLOW_DEMO_MODE=false. Status=MODEL_NOT_CONFIGURED.",
                weights_path,
            )
            self.model = None
            self.status = ServiceStatus.MODEL_NOT_CONFIGURED
            self.is_demo = False
            self.setup_instructions = (
                f"Trained model weights not found at '{weights_path}'. "
                "To enable inference: (1) Prepare NIH ChestX-ray14 or CheXpert dataset under their respective licenses, "
                "(2) Train with 'python training/train.py --data-dir <path> --csv <labels.csv> --output weights/densenet121_chestxray.pth', "
                "or (3) Place a valid 14-class DenseNet121 checkpoint at MODEL_WEIGHTS_PATH and restart the AI service. "
                "For UI integration testing only, set ALLOW_DEMO_MODE=true in ai-service/.env."
            )
