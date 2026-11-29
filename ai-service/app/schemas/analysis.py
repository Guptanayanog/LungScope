"""Pydantic schemas for AI service requests and responses."""

from enum import Enum
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class ServiceStatus(str, Enum):
    READY = "READY"
    DEMO_MODE = "DEMO_MODE"
    MODEL_NOT_CONFIGURED = "MODEL_NOT_CONFIGURED"
    ERROR = "ERROR"


class ImageMetadata(BaseModel):
    width: int
    height: int
    original_format: str
    color_mode: str
    channels: int
    is_dicom: bool = False
    dicom_metadata: Optional[Dict[str, Any]] = None
    quality_warnings: List[str] = Field(default_factory=list)
    is_suitable_for_model: bool = True


class FindingPrediction(BaseModel):
    name: str
    description: str
    score: float = Field(..., ge=0.0, le=1.0)
    threshold: float = Field(..., ge=0.0, le=1.0)
    flagged: bool
    interpretation: str
    evaluation_status: str


class AnalysisSummary(BaseModel):
    flagged_findings: List[str]
    unflagged_findings: List[str]
    limitations: List[str]
    quality_warnings: List[str]
    disclaimer: str


class PredictionResponse(BaseModel):
    status: ServiceStatus
    is_demo: bool = False
    model_name: str
    model_version: str
    dataset_info: str
    inference_time_ms: float
    image_metadata: ImageMetadata
    findings: List[FindingPrediction]
    summary: AnalysisSummary
    heatmap_base64: Optional[str] = None
    heatmap_overlay_base64: Optional[str] = None
    heatmap_target_finding: Optional[str] = None
    heatmap_disclaimer: Optional[str] = None


class HeatmapResponse(BaseModel):
    status: ServiceStatus
    is_demo: bool = False
    model_version: str
    target_finding: str
    target_score: float
    heatmap_base64: str
    overlay_base64: str
    disclaimer: str


class ValidateImageResponse(BaseModel):
    valid: bool
    image_metadata: ImageMetadata
    message: str


class HealthResponse(BaseModel):
    status: ServiceStatus
    model_loaded: bool
    is_demo_mode: bool
    model_name: str
    model_version: str
    weights_path: str
    supported_findings_count: int
    setup_instructions: Optional[str] = None
    dataset_info: str
