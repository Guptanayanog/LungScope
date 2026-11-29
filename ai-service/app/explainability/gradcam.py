"""Grad-CAM visual explainability for DenseNet121 chest X-ray predictions."""

import base64
import io
from typing import Tuple

import cv2
import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F
from PIL import Image


class DenseNetGradCAM:
    """Computes Grad-CAM activation maps on DenseNet121's final convolutional block."""

    def __init__(self, model: nn.Module):
        self.model = model
        self.target_layer = model.features.norm5
        self._activations = None
        self._gradients = None

    def generate(
        self,
        input_tensor: torch.Tensor,
        original_rgb: np.ndarray,
        target_class_idx: int,
    ) -> Tuple[str, str]:
        """Return (heatmap_png_base64, overlay_png_base64) for the given target class index."""
        self._activations = None
        self._gradients = None

        def forward_hook(_module, _inp, output):
            self._activations = output
            output.retain_grad()

        handle = self.target_layer.register_forward_hook(forward_hook)
        try:
            self.model.zero_grad(set_to_none=True)
            tensor = input_tensor.clone().detach().requires_grad_(True)
            logits = self.model(tensor)
            target_score = logits[0, target_class_idx]
            target_score.backward()

            if self._activations is None or self._activations.grad is None:
                raise RuntimeError("Grad-CAM hooks failed to capture activations or gradients.")

            activations = self._activations.detach()[0]  # C x H x W
            gradients = self._activations.grad.detach()[0]  # C x H x W

            weights = torch.mean(gradients, dim=(1, 2))  # C
            cam = torch.zeros(activations.shape[1:], dtype=torch.float32, device=activations.device)
            for idx, weight in enumerate(weights):
                cam += weight * activations[idx]

            cam = F.relu(cam)
            cam_np = cam.cpu().numpy()
            if np.max(cam_np) > 1e-8:
                cam_np = (cam_np - np.min(cam_np)) / (np.max(cam_np) - np.min(cam_np))
            else:
                cam_np = np.zeros_like(cam_np)

            h, w = original_rgb.shape[:2]
            cam_resized = cv2.resize(cam_np, (w, h), interpolation=cv2.INTER_CUBIC)
            cam_uint8 = np.uint8(np.clip(cam_resized * 255.0, 0, 255))

            heatmap_bgr = cv2.applyColorMap(cam_uint8, cv2.COLORMAP_JET)
            heatmap_rgb = cv2.cvtColor(heatmap_bgr, cv2.COLOR_BGR2RGB)

            overlay_rgb = cv2.addWeighted(original_rgb, 0.58, heatmap_rgb, 0.42, 0)

            return _encode_png_base64(heatmap_rgb), _encode_png_base64(overlay_rgb)
        finally:
            handle.remove()
            self.model.zero_grad(set_to_none=True)


def _encode_png_base64(rgb_array: np.ndarray) -> str:
    buf = io.BytesIO()
    Image.fromarray(rgb_array).save(buf, format="PNG")
    return base64.b64encode(buf.getvalue()).decode("ascii")
