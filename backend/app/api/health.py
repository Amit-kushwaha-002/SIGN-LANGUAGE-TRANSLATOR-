"""Health check and system readiness endpoint."""

from __future__ import annotations

from datetime import datetime, timezone
from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.database.session import get_db
from app.ml.model_manager import model_manager

router = APIRouter(tags=["Health"])


@router.get("/api/health")
def health_check(db: Session = Depends(get_db)) -> dict:
    """Verify backend process, SQLite connectivity, and model readiness."""
    settings = get_settings()
    db_ok = False
    try:
        db.execute(text("SELECT 1"))
        db_ok = True
    except Exception:
        db_ok = False

    return {
        "status": "ok" if db_ok else "degraded",
        "service": settings.app_name,
        "environment": settings.app_env,
        "database": "connected" if db_ok else "error",
        "models": {
            "hand_landmarker": settings.hand_landmarker_task_path.is_file(),
            "static": model_manager.static_available,
            "dynamic": model_manager.dynamic_available,
        },
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
