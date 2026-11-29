"""FastAPI application entrypoint for LungScope AI service."""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import router
from app.config import Settings, get_settings
from app.inference.predictor import InferencePredictor
from app.models.registry import ModelRegistry


def create_app(custom_settings: Settings | None = None) -> FastAPI:
    settings = custom_settings or get_settings()

    logging.basicConfig(
        level=getattr(logging, settings.log_level.upper(), logging.INFO),
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    )

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        registry = ModelRegistry()
        registry.load(settings)
        app.state.settings = settings
        app.state.registry = registry
        app.state.predictor = InferencePredictor(registry=registry, settings=settings)
        yield

    application = FastAPI(
        title="LungScope AI Inference Service",
        description="PyTorch DenseNet121 multi-label chest X-ray inference and Grad-CAM explainability API.",
        version="1.0.0",
        lifespan=lifespan,
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=False,
        allow_methods=["GET", "POST"],
        allow_headers=["*"],
    )

    application.include_router(router)
    return application


app = create_app()

if __name__ == "__main__":
    import uvicorn

    cfg = get_settings()
    uvicorn.run("main:app", host=cfg.host, port=cfg.port, reload=False)
