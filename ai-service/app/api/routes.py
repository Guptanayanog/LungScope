"""FastAPI endpoints for LungScope AI service."""

import asyncio
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, Header, HTTPException, Request, UploadFile, status

from app.config import Settings, get_settings
from app.inference.predictor import InferencePredictor, ModelNotConfiguredError
from app.models.labels import MEDICAL_DISCLAIMER, SUPPORTED_FINDINGS
from app.preprocessing.image_loader import ImageValidationError, validate_and_preprocess_image
from app.schemas.analysis import (
    HealthResponse,
    HeatmapResponse,
    PredictionResponse,
    ValidateImageResponse,
)

router = APIRouter()


def verify_api_key(
    x_api_key: Optional[str] = Header(default=None),
    settings: Settings = Depends(get_settings),
) -> None:
    if settings.ai_service_api_key and x_api_key != settings.ai_service_api_key:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"error_code": "INVALID_API_KEY", "message": "Invalid or missing AI service API key."},
        )


def get_predictor(request: Request) -> InferencePredictor:
    return request.app.state.predictor


@router.get("/health", response_model=HealthResponse, tags=["System"])
async def health_check(request: Request) -> HealthResponse:
    registry = request.app.state.registry
    return HealthResponse(
        status=registry.status,
        model_loaded=registry.model is not None,
        is_demo_mode=registry.is_demo,
        model_name=registry.model_name,
        model_version=registry.model_version,
        weights_path=request.app.state.settings.model_weights_path,
        supported_findings_count=len(registry.class_names),
        setup_instructions=registry.setup_instructions,
        dataset_info=registry.dataset_info,
    )


@router.get("/model-info", tags=["System"])
async def model_info(request: Request) -> dict:
    registry = request.app.state.registry
    return {
        "status": registry.status,
        "model_name": registry.model_name,
        "model_version": registry.model_version,
        "is_demo_mode": registry.is_demo,
        "dataset_info": registry.dataset_info,
        "supported_findings": SUPPORTED_FINDINGS,
        "disclaimer": MEDICAL_DISCLAIMER,
    }


@router.post("/validate-image", response_model=ValidateImageResponse, tags=["Validation"])
async def validate_image(
    file: UploadFile = File(...),
    settings: Settings = Depends(get_settings),
    _: None = Depends(verify_api_key),
) -> ValidateImageResponse:
    data = await file.read()
    try:
        processed = validate_and_preprocess_image(data, file.filename or "upload", settings)
        return ValidateImageResponse(
            valid=True,
            image_metadata=processed.metadata,
            message="Image validated successfully.",
        )
    except ImageValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"error_code": exc.code, "message": exc.message},
        ) from exc


@router.post("/predict", response_model=PredictionResponse, tags=["Inference"])
async def predict_xray(
    file: UploadFile = File(...),
    include_heatmap: bool = Form(default=True),
    predictor: InferencePredictor = Depends(get_predictor),
    _: None = Depends(verify_api_key),
) -> PredictionResponse:
    data = await file.read()
    try:
        return await predictor.predict(data, file.filename or "upload", include_heatmap=include_heatmap)
    except ModelNotConfiguredError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"error_code": "MODEL_NOT_CONFIGURED", "message": str(exc)},
        ) from exc
    except ImageValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"error_code": exc.code, "message": exc.message},
        ) from exc
    except asyncio.TimeoutError as exc:
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail={"error_code": "INFERENCE_TIMEOUT", "message": "AI inference timed out."},
        ) from exc


@router.post("/generate-heatmap", response_model=HeatmapResponse, tags=["Explainability"])
async def generate_heatmap(
    file: UploadFile = File(...),
    target_finding: Optional[str] = Form(default=None),
    predictor: InferencePredictor = Depends(get_predictor),
    _: None = Depends(verify_api_key),
) -> HeatmapResponse:
    data = await file.read()
    try:
        return await predictor.generate_heatmap(
            data, file.filename or "upload", target_finding=target_finding
        )
    except ModelNotConfiguredError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"error_code": "MODEL_NOT_CONFIGURED", "message": str(exc)},
        ) from exc
    except ImageValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"error_code": exc.code, "message": exc.message},
        ) from exc
    except asyncio.TimeoutError as exc:
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail={"error_code": "HEATMAP_TIMEOUT", "message": "Heatmap generation timed out."},
        ) from exc
