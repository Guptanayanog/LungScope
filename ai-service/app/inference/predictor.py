"""Async-safe inference and Grad-CAM orchestration service."""

import asyncio
import time
from typing import Optional

import torch

from app.config import Settings
from app.explainability.gradcam import DenseNetGradCAM
from app.models.labels import FINDING_DESCRIPTIONS, MEDICAL_DISCLAIMER, MODEL_LIMITATIONS
from app.models.registry import ModelRegistry
from app.preprocessing.image_loader import ProcessedImage, validate_and_preprocess_image
from app.schemas.analysis import (
    AnalysisSummary,
    FindingPrediction,
    HeatmapResponse,
    PredictionResponse,
    ServiceStatus,
)

HEATMAP_DISCLAIMER = (
    "Explanatory Grad-CAM visualization highlighting regions that influenced the model's score. "
    "This is NOT a clinically verified segmentation or proof of abnormality."
)


class ModelNotConfiguredError(Exception):
    """Raised when inference is requested without valid trained weights and demo mode disabled."""


class InferencePredictor:
    """Runs threadpool inference guarded by an asyncio concurrency semaphore and timeout."""

    def __init__(self, registry: ModelRegistry, settings: Settings):
        self.registry = registry
        self.settings = settings
        self._semaphore = asyncio.Semaphore(settings.max_concurrent_inferences)

    def _ensure_ready(self) -> None:
        if self.registry.status == ServiceStatus.MODEL_NOT_CONFIGURED or self.registry.model is None:
            raise ModelNotConfiguredError(
                self.registry.setup_instructions
                or "AI model weights are not configured. Inference cannot proceed."
            )

    def _run_predict_sync(
        self,
        image_bytes: bytes,
        filename: str,
        include_heatmap: bool,
    ) -> PredictionResponse:
        self._ensure_ready()
        start = time.perf_counter()

        processed: ProcessedImage = validate_and_preprocess_image(
            image_bytes, filename, self.settings
        )
        tensor = processed.tensor.to(self.registry.device)

        with torch.no_grad():
            logits = self.registry.model(tensor)
            probs = torch.sigmoid(logits)[0].detach().cpu().tolist()

        findings = []
        flagged_names = []
        unflagged_names = []
        top_idx = 0
        top_score = -1.0

        for idx, (label, raw_score) in enumerate(zip(self.registry.class_names, probs)):
            score = round(float(raw_score), 4)
            threshold = float(self.registry.thresholds.get(label, self.settings.default_flag_threshold))
            flagged = score >= threshold
            if score > top_score:
                top_score = score
                top_idx = idx

            if flagged:
                flagged_names.append(label)
                interpretation = (
                    "Possible finding detected by AI model. Requires clinical interpretation by a qualified professional."
                )
            else:
                unflagged_names.append(label)
                interpretation = (
                    "Not flagged above threshold; does not rule out radiographic abnormality."
                )

            if self.registry.is_demo:
                eval_status = "DEMO_UNVALIDATED"
            else:
                eval_status = "RESEARCH_DECISION_SUPPORT"

            findings.append(
                FindingPrediction(
                    name=label,
                    description=FINDING_DESCRIPTIONS.get(label, ""),
                    score=score,
                    threshold=threshold,
                    flagged=flagged,
                    interpretation=interpretation,
                    evaluation_status=eval_status,
                )
            )

        findings.sort(key=lambda f: f.score, reverse=True)

        heatmap_b64: Optional[str] = None
        overlay_b64: Optional[str] = None
        target_finding: Optional[str] = None
        if include_heatmap:
            target_finding = self.registry.class_names[top_idx]
            gradcam = DenseNetGradCAM(self.registry.model)
            heatmap_b64, overlay_b64 = gradcam.generate(
                tensor, processed.rgb_array, target_class_idx=top_idx
            )

        elapsed_ms = round((time.perf_counter() - start) * 1000.0, 2)

        limitations = list(MODEL_LIMITATIONS)
        if self.registry.is_demo:
            limitations.insert(
                0,
                "DEMO MODE ACTIVE: Output generated using untrained demonstration weights for UI/workflow testing only.",
            )

        summary = AnalysisSummary(
            flagged_findings=flagged_names,
            unflagged_findings=unflagged_names,
            limitations=limitations,
            quality_warnings=processed.metadata.quality_warnings,
            disclaimer=MEDICAL_DISCLAIMER,
        )

        return PredictionResponse(
            status=self.registry.status,
            is_demo=self.registry.is_demo,
            model_name=self.registry.model_name,
            model_version=self.registry.model_version,
            dataset_info=self.registry.dataset_info,
            inference_time_ms=elapsed_ms,
            image_metadata=processed.metadata,
            findings=findings,
            summary=summary,
            heatmap_base64=heatmap_b64,
            heatmap_overlay_base64=overlay_b64,
            heatmap_target_finding=target_finding,
            heatmap_disclaimer=HEATMAP_DISCLAIMER if include_heatmap else None,
        )

    def _run_heatmap_sync(
        self,
        image_bytes: bytes,
        filename: str,
        target_finding: Optional[str],
    ) -> HeatmapResponse:
        self._ensure_ready()
        processed = validate_and_preprocess_image(image_bytes, filename, self.settings)
        tensor = processed.tensor.to(self.registry.device)

        with torch.no_grad():
            logits = self.registry.model(tensor)
            probs = torch.sigmoid(logits)[0].detach().cpu().tolist()

        if target_finding and target_finding in self.registry.class_names:
            target_idx = self.registry.class_names.index(target_finding)
        else:
            target_idx = max(range(len(probs)), key=lambda i: probs[i])

        chosen_label = self.registry.class_names[target_idx]
        chosen_score = round(float(probs[target_idx]), 4)

        gradcam = DenseNetGradCAM(self.registry.model)
        heatmap_b64, overlay_b64 = gradcam.generate(
            tensor, processed.rgb_array, target_class_idx=target_idx
        )

        return HeatmapResponse(
            status=self.registry.status,
            is_demo=self.registry.is_demo,
            model_version=self.registry.model_version,
            target_finding=chosen_label,
            target_score=chosen_score,
            heatmap_base64=heatmap_b64,
            overlay_base64=overlay_b64,
            disclaimer=HEATMAP_DISCLAIMER,
        )

    async def predict(
        self, image_bytes: bytes, filename: str, include_heatmap: bool = True
    ) -> PredictionResponse:
        async with self._semaphore:
            return await asyncio.wait_for(
                asyncio.to_thread(
                    self._run_predict_sync, image_bytes, filename, include_heatmap
                ),
                timeout=self.settings.inference_timeout_seconds,
            )

    async def generate_heatmap(
        self, image_bytes: bytes, filename: str, target_finding: Optional[str] = None
    ) -> HeatmapResponse:
        async with self._semaphore:
            return await asyncio.wait_for(
                asyncio.to_thread(
                    self._run_heatmap_sync, image_bytes, filename, target_finding
                ),
                timeout=self.settings.inference_timeout_seconds,
            )
