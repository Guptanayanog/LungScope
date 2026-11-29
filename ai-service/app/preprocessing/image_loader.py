"""Image and DICOM validation and model-specific preprocessing."""

import io
from dataclasses import dataclass
from typing import Any, Dict, List, Tuple

import cv2
import numpy as np
import pydicom
from pydicom.errors import InvalidDicomError
try:
    from pydicom.pixels import apply_voi_lut
except ImportError:
    from pydicom.pixel_data_handlers.util import apply_voi_lut
from PIL import Image, ImageOps, UnidentifiedImageError
import torch
from torchvision import transforms

from app.config import Settings
from app.schemas.analysis import ImageMetadata

MIN_IMAGE_DIM = 128
MAX_IMAGE_DIM = 8192
SUPPORTED_IMAGE_MODES = {"L", "RGB", "RGBA", "I;16", "I", "P"}


class ImageValidationError(Exception):
    """Raised when an uploaded file cannot be safely validated or decoded."""

    def __init__(self, code: str, message: str):
        self.code = code
        self.message = message
        super().__init__(message)


@dataclass
class ProcessedImage:
    rgb_array: np.ndarray  # H x W x 3 uint8
    tensor: torch.Tensor  # 1 x 3 x S x S float32
    metadata: ImageMetadata


def _is_dicom_bytes(data: bytes, filename: str = "") -> bool:
    if len(data) >= 132 and data[128:132] == b"DICM":
        return True
    return filename.lower().endswith(".dcm")


def _extract_dicom_image(data: bytes) -> Tuple[np.ndarray, Dict[str, Any], List[str]]:
    """Decode a DICOM file safely without exposing patient-identifying tags."""
    try:
        ds = pydicom.dcmread(io.BytesIO(data), force=False)
    except InvalidDicomError as exc:
        raise ImageValidationError(
            "INVALID_DICOM",
            "Uploaded file is not a valid DICOM medical image.",
        ) from exc
    except Exception as exc:
        raise ImageValidationError(
            "CORRUPTED_DICOM",
            f"Unable to parse DICOM structure: {exc}",
        ) from exc

    if not hasattr(ds, "PixelData"):
        raise ImageValidationError(
            "DICOM_NO_PIXEL_DATA",
            "DICOM file does not contain image pixel data.",
        )

    try:
        arr = ds.pixel_array.astype(np.float32)
    except Exception as exc:
        raise ImageValidationError(
            "DICOM_DECODE_FAILED",
            f"Failed to decode DICOM pixel array (compressed transfer syntax may require additional codecs): {exc}",
        ) from exc

    # Handle multi-frame DICOMs by taking the first frame with warning
    warnings: List[str] = []
    if arr.ndim == 3 and arr.shape[2] not in (3, 4):
        warnings.append("Multi-frame DICOM detected; analyzing first frame only.")
        arr = arr[0]
    elif arr.ndim > 3:
        warnings.append("Multi-dimensional DICOM detected; extracting first 2D slice.")
        arr = arr[0]

    # Apply modality rescale & VOI LUT if present
    slope = float(getattr(ds, "RescaleSlope", 1.0))
    intercept = float(getattr(ds, "RescaleIntercept", 0.0))
    arr = arr * slope + intercept

    try:
        arr = apply_voi_lut(arr, ds).astype(np.float32)
    except Exception:
        pass

    photometric = str(getattr(ds, "PhotometricInterpretation", "MONOCHROME2")).upper()
    if photometric == "MONOCHROME1":
        arr = np.max(arr) - arr

    # Normalize to 0..255 uint8
    arr_min, arr_max = float(np.min(arr)), float(np.max(arr))
    if arr_max - arr_min < 1e-6:
        raise ImageValidationError(
            "BLANK_IMAGE",
            "DICOM image appears to contain uniform or blank pixel values.",
        )
    norm = ((arr - arr_min) / (arr_max - arr_min) * 255.0).clip(0, 255).astype(np.uint8)

    if norm.ndim == 2:
        rgb = np.stack([norm, norm, norm], axis=-1)
    elif norm.ndim == 3 and norm.shape[2] == 3:
        rgb = norm
    elif norm.ndim == 3 and norm.shape[2] == 4:
        rgb = norm[:, :, :3]
    else:
        raise ImageValidationError(
            "UNSUPPORTED_DICOM_SHAPE",
            f"Unsupported DICOM pixel array dimensions: {norm.shape}",
        )

    modality = str(getattr(ds, "Modality", "UNKNOWN")).upper()
    view_position = str(getattr(ds, "ViewPosition", "UNKNOWN")).upper()
    body_part = str(getattr(ds, "BodyPartExamined", "UNKNOWN")).upper()

    if modality not in ("DX", "CR", "XR", "RG", "UNKNOWN"):
        warnings.append(
            f"DICOM modality '{modality}' is not a standard projection radiograph (DX/CR); model accuracy may be unreliable."
        )
    if view_position not in ("PA", "AP", "UNKNOWN", ""):
        warnings.append(
            f"DICOM ViewPosition '{view_position}' may be non-frontal; model expects frontal PA/AP chest radiographs."
        )
    if body_part not in ("CHEST", "THORAX", "UNKNOWN", ""):
        warnings.append(
            f"DICOM BodyPartExamined '{body_part}' does not indicate chest/thorax."
        )

    # Strictly omit PatientName, PatientID, PatientBirthDate, InstitutionName, etc.
    safe_dicom_meta = {
        "modality": modality,
        "view_position": view_position,
        "body_part_examined": body_part,
        "photometric_interpretation": photometric,
        "rows": int(rgb.shape[0]),
        "columns": int(rgb.shape[1]),
    }
    return rgb, safe_dicom_meta, warnings


def _extract_standard_image(data: bytes) -> Tuple[np.ndarray, str, str, int]:
    """Decode standard raster image (JPEG/PNG) safely."""
    try:
        with Image.open(io.BytesIO(data)) as img:
            img.verify()
        with Image.open(io.BytesIO(data)) as img:
            orig_format = (img.format or "UNKNOWN").upper()
            if orig_format not in ("JPEG", "PNG"):
                raise ImageValidationError(
                    "UNSUPPORTED_FORMAT",
                    f"Unsupported image format '{orig_format}'. Supported raster formats: JPEG, PNG (plus DICOM).",
                )
            color_mode = img.mode
            if color_mode not in SUPPORTED_IMAGE_MODES:
                raise ImageValidationError(
                    "UNSUPPORTED_COLOR_MODE",
                    f"Unsupported image color mode '{color_mode}'.",
                )
            channels = len(img.getbands())
            img = ImageOps.exif_transpose(img)
            rgb_img = img.convert("RGB")
            rgb = np.array(rgb_img, dtype=np.uint8)
            return rgb, orig_format, color_mode, channels
    except ImageValidationError:
        raise
    except (UnidentifiedImageError, OSError, SyntaxError) as exc:
        raise ImageValidationError(
            "CORRUPTED_IMAGE",
            "Uploaded image is corrupted or cannot be decoded.",
        ) from exc


def _assess_chest_xray_suitability(rgb: np.ndarray) -> Tuple[List[str], bool]:
    """Run non-invasive image quality & frontal chest suitability heuristics."""
    warnings: List[str] = []
    suitable = True

    height, width = rgb.shape[:2]
    if height < MIN_IMAGE_DIM or width < MIN_IMAGE_DIM:
        raise ImageValidationError(
            "IMAGE_TOO_SMALL",
            f"Image dimensions ({width}x{height}) are below minimum {MIN_IMAGE_DIM}x{MIN_IMAGE_DIM} pixels.",
        )
    if height > MAX_IMAGE_DIM or width > MAX_IMAGE_DIM:
        raise ImageValidationError(
            "IMAGE_TOO_LARGE",
            f"Image dimensions ({width}x{height}) exceed maximum {MAX_IMAGE_DIM}x{MAX_IMAGE_DIM} pixels.",
        )

    aspect_ratio = width / float(height)
    if aspect_ratio < 0.55 or aspect_ratio > 1.8:
        warnings.append(
            f"Unusual aspect ratio ({aspect_ratio:.2f}). Standard frontal chest X-rays are typically near square or portrait."
        )

    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
    std_intensity = float(np.std(gray))
    if std_intensity < 8.0:
        suitable = False
        warnings.append(
            "Very low image contrast/variance detected; image may be blank or severely under/over-exposed."
        )

    # Check if image is strongly colored (non-grayscale photo, diagram, etc.)
    r, g, b = rgb[:, :, 0].astype(np.int16), rgb[:, :, 1].astype(np.int16), rgb[:, :, 2].astype(np.int16)
    chroma_diff = float(np.mean(np.abs(r - g) + np.abs(g - b) + np.abs(r - b)) / 3.0)
    if chroma_diff > 18.0:
        suitable = False
        warnings.append(
            "High color saturation detected. Chest X-rays are grayscale radiographs; ensure this is not a non-medical color photograph."
        )

    if min(height, width) < 224:
        warnings.append(
            f"Resolution ({width}x{height}) is below model native input size (224x224); upscaling may reduce detail."
        )

    return warnings, suitable


def validate_and_preprocess_image(
    data: bytes,
    filename: str,
    settings: Settings,
) -> ProcessedImage:
    """Validate uploaded bytes (JPEG/PNG/DICOM) and prepare model-specific tensor."""
    if not data or len(data) == 0:
        raise ImageValidationError("EMPTY_FILE", "Uploaded file is empty.")

    max_bytes = settings.max_upload_size_mb * 1024 * 1024
    if len(data) > max_bytes:
        raise ImageValidationError(
            "FILE_TOO_LARGE",
            f"File exceeds maximum allowed size of {settings.max_upload_size_mb} MB.",
        )

    is_dicom = _is_dicom_bytes(data, filename)
    quality_warnings: List[str] = []
    dicom_meta = None

    if is_dicom:
        rgb, dicom_meta, dicom_warnings = _extract_dicom_image(data)
        quality_warnings.extend(dicom_warnings)
        orig_format = "DICOM"
        color_mode = dicom_meta.get("photometric_interpretation", "MONOCHROME2")
        channels = 1 if rgb.shape[2] == 3 and np.array_equal(rgb[:, :, 0], rgb[:, :, 1]) else 3
    else:
        rgb, orig_format, color_mode, channels = _extract_standard_image(data)

    heuristic_warnings, suitable = _assess_chest_xray_suitability(rgb)
    quality_warnings.extend(heuristic_warnings)

    pil_rgb = Image.fromarray(rgb)
    preprocess_pipeline = transforms.Compose(
        [
            transforms.Resize((settings.model_input_size, settings.model_input_size)),
            transforms.ToTensor(),
            transforms.Normalize(mean=settings.norm_mean, std=settings.norm_std),
        ]
    )
    tensor = preprocess_pipeline(pil_rgb).unsqueeze(0)

    metadata = ImageMetadata(
        width=int(rgb.shape[1]),
        height=int(rgb.shape[0]),
        original_format=orig_format,
        color_mode=color_mode,
        channels=channels,
        is_dicom=is_dicom,
        dicom_metadata=dicom_meta,
        quality_warnings=quality_warnings,
        is_suitable_for_model=suitable,
    )
    return ProcessedImage(rgb_array=rgb, tensor=tensor, metadata=metadata)
