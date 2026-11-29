"""Pytest suite for LungScope AI Python inference service."""

import base64
import io
import os
import sys

import numpy as np
import pydicom
from pydicom.dataset import FileDataset, FileMetaDataset
from pydicom.uid import ExplicitVRLittleEndian, SecondaryCaptureImageStorage
from PIL import Image
import pytest
from fastapi.testclient import TestClient
import torch

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.config import Settings
from app.models.labels import SUPPORTED_FINDINGS
from app.models.registry import build_densenet121_classifier
from app.preprocessing.image_loader import ImageValidationError, validate_and_preprocess_image
from main import create_app
from training.dataset import split_by_patient
from training.evaluate import evaluate_multilabel_predictions


def _make_png_bytes(width: int = 256, height: int = 256, color: bool = False) -> bytes:
    if color:
        arr = np.random.randint(0, 255, (height, width, 3), dtype=np.uint8)
        img = Image.fromarray(arr, mode="RGB")
    else:
        grad = np.tile(np.linspace(20, 230, width, dtype=np.uint8), (height, 1))
        img = Image.fromarray(grad, mode="L")
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def _make_dicom_bytes(width: int = 256, height: int = 256) -> bytes:
    file_meta = FileMetaDataset()
    file_meta.MediaStorageSOPClassUID = SecondaryCaptureImageStorage
    file_meta.MediaStorageSOPInstanceUID = pydicom.uid.generate_uid()
    file_meta.TransferSyntaxUID = ExplicitVRLittleEndian

    ds = FileDataset("test.dcm", {}, file_meta=file_meta, preamble=b"\0" * 128)
    ds.Modality = "DX"
    ds.ViewPosition = "PA"
    ds.BodyPartExamined = "CHEST"
    ds.PhotometricInterpretation = "MONOCHROME2"
    ds.Rows = height
    ds.Columns = width
    ds.SamplesPerPixel = 1
    ds.BitsAllocated = 8
    ds.BitsStored = 8
    ds.HighBit = 7
    ds.PixelRepresentation = 0
    arr = np.tile(np.linspace(10, 240, width, dtype=np.uint8), (height, 1))
    ds.PixelData = arr.tobytes()

    buf = io.BytesIO()
    ds.save_as(buf, enforce_file_format=True)
    return buf.getvalue()


def test_missing_model_returns_model_not_configured(tmp_path):
    settings = Settings(
        model_weights_path=str(tmp_path / "nonexistent.pth"),
        allow_demo_mode=False,
        ai_service_api_key="test-key",
    )
    app = create_app(settings)
    with TestClient(app) as client:
        health = client.get("/health")
        assert health.status_code == 200
        body = health.json()
        assert body["status"] == "MODEL_NOT_CONFIGURED"
        assert body["model_loaded"] is False

        resp = client.post(
            "/predict",
            headers={"x-api-key": "test-key"},
            files={"file": ("xray.png", _make_png_bytes(), "image/png")},
        )
        assert resp.status_code == 503
        assert resp.json()["detail"]["error_code"] == "MODEL_NOT_CONFIGURED"


def test_trained_checkpoint_inference_and_gradcam(tmp_path):
    weights_file = tmp_path / "densenet121_test.pth"
    model = build_densenet121_classifier(len(SUPPORTED_FINDINGS))
    torch.save(
        {
            "state_dict": model.state_dict(),
            "model_version": "1.0.0-test",
            "dataset_info": "Unit test checkpoint",
        },
        weights_file,
    )

    settings = Settings(
        model_weights_path=str(weights_file),
        allow_demo_mode=False,
        ai_service_api_key="test-key",
    )
    app = create_app(settings)
    with TestClient(app) as client:
        health = client.get("/health").json()
        assert health["status"] == "READY"
        assert health["model_loaded"] is True

        resp = client.post(
            "/predict",
            headers={"x-api-key": "test-key"},
            files={"file": ("xray.png", _make_png_bytes(), "image/png")},
            data={"include_heatmap": "true"},
        )
        assert resp.status_code == 200
        payload = resp.json()
        assert payload["status"] == "READY"
        assert payload["is_demo"] is False
        assert len(payload["findings"]) == 14
        for f in payload["findings"]:
            assert 0.0 <= f["score"] <= 1.0
        assert payload["heatmap_base64"] is not None
        assert len(base64.b64decode(payload["heatmap_base64"])) > 100

        hm = client.post(
            "/generate-heatmap",
            headers={"x-api-key": "test-key"},
            files={"file": ("xray.png", _make_png_bytes(), "image/png")},
            data={"target_finding": "Cardiomegaly"},
        )
        assert hm.status_code == 200
        assert hm.json()["target_finding"] == "Cardiomegaly"


def test_dicom_and_invalid_image_validation(tmp_path):
    settings = Settings(model_weights_path=str(tmp_path / "missing.pth"))

    # Valid DICOM
    dicom_res = validate_and_preprocess_image(_make_dicom_bytes(), "chest.dcm", settings)
    assert dicom_res.metadata.is_dicom is True
    assert dicom_res.tensor.shape == (1, 3, 224, 224)

    # Corrupted bytes
    with pytest.raises(ImageValidationError) as exc_info:
        validate_and_preprocess_image(b"not-an-image", "bad.png", settings)
    assert exc_info.value.code == "CORRUPTED_IMAGE"

    # Too small image
    small_png = _make_png_bytes(width=64, height=64)
    with pytest.raises(ImageValidationError) as small_exc:
        validate_and_preprocess_image(small_png, "tiny.png", settings)
    assert small_exc.value.code == "IMAGE_TOO_SMALL"


def test_patient_split_prevents_leakage_and_metrics():
    records = [
        {"image": f"img_{i}.png", "patient_id": f"P{i // 2}", "target": np.zeros(14)}
        for i in range(20)
    ]
    tr, va, te = split_by_patient(records)
    tr_p = {r["patient_id"] for r in tr}
    va_p = {r["patient_id"] for r in va}
    te_p = {r["patient_id"] for r in te}
    assert tr_p.isdisjoint(va_p)
    assert tr_p.isdisjoint(te_p)
    assert va_p.isdisjoint(te_p)

    y_true = np.array([[1, 0], [0, 1], [1, 1], [0, 0]])
    y_prob = np.array([[0.9, 0.1], [0.2, 0.8], [0.7, 0.6], [0.1, 0.2]])
    metrics = evaluate_multilabel_predictions(y_true, y_prob, ["Atelectasis", "Cardiomegaly"])
    assert metrics["macro_auroc"] == 1.0
