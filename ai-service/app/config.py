"""Configuration settings for the LungScope AI Python inference service."""

from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Environment-backed settings for the FastAPI AI service."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    host: str = "0.0.0.0"
    port: int = 8000
    log_level: str = "INFO"

    ai_service_api_key: str = ""
    allowed_origins: str = "http://localhost:5000,http://localhost:5173"

    model_name: str = "densenet121-chestxray"
    model_version: str = "1.0.0"
    model_weights_path: str = "./weights/densenet121_chestxray.pth"
    model_input_size: int = 224
    model_normalization_mean: str = "0.485,0.456,0.406"
    model_normalization_std: str = "0.229,0.224,0.225"
    default_flag_threshold: float = 0.50

    allow_demo_mode: bool = False

    max_concurrent_inferences: int = 4
    inference_timeout_seconds: int = 30
    max_upload_size_mb: int = 25

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.allowed_origins.split(",") if o.strip()]

    @property
    def norm_mean(self) -> List[float]:
        return [float(x.strip()) for x in self.model_normalization_mean.split(",")]

    @property
    def norm_std(self) -> List[float]:
        return [float(x.strip()) for x in self.model_normalization_std.split(",")]


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings."""
    return Settings()
