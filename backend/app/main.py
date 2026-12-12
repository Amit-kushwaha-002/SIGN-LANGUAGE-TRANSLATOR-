"""FastAPI application entrypoint for SignBridge AI."""

from __future__ import annotations

import sys
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

ROOT_DIR = Path(__file__).resolve().parents[2]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from app.api import auth, health, history, inference, models, settings as settings_api, signs, ws  # noqa: E402
from app.core.config import get_settings  # noqa: E402
from app.core.logging_config import configure_logging  # noqa: E402
from app.database.seed import seed_database  # noqa: E402
from app.database.session import SessionLocal, init_db  # noqa: E402
from app.ml.model_manager import model_manager  # noqa: E402


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize SQLite tables, seed ISL reference catalog, and load trained models."""
    cfg = get_settings()
    logger = configure_logging(cfg.debug)
    logger.info("Starting SignBridge AI backend (%s)", cfg.app_env)
    if cfg.using_ephemeral_secret:
        logger.warning(
            "SECRET_KEY is not set; using an ephemeral development secret for this process."
        )

    init_db()
    model_manager.load_models()
    with SessionLocal() as db:
        seed_database(db)
        model_manager.sync_database_metadata(db)

    yield
    logger.info("Shutting down SignBridge AI backend.")


def create_app() -> FastAPI:
    cfg = get_settings()
    app = FastAPI(
        title="SignBridge AI API",
        description="Real-Time Indian Sign Language Translator API — Breaking Barriers, Connecting People.",
        version="1.0.0",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(health.router)
    app.include_router(auth.router)
    app.include_router(models.router)
    app.include_router(inference.router)
    app.include_router(signs.router)
    app.include_router(history.router)
    app.include_router(settings_api.router)
    app.include_router(ws.router)

    return app


app = create_app()
