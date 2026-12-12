"""Model status and supported label endpoints."""

from __future__ import annotations

from fastapi import APIRouter

from app.ml.model_manager import model_manager

router = APIRouter(prefix="/api/models", tags=["Models"])


@router.get("/status")
def get_models_status() -> dict:
    """Return actual trained model availability, evaluation metrics, and labels."""
    return model_manager.get_status_payload()


@router.get("/labels")
def get_model_labels() -> dict:
    """Return class labels supported by actually loaded static and dynamic models."""
    status_payload = model_manager.get_status_payload()
    return {
        "static_available": status_payload["static"]["available"],
        "static_labels": status_payload["static"]["labels"],
        "dynamic_available": status_payload["dynamic"]["available"],
        "dynamic_labels": status_payload["dynamic"]["labels"],
    }
