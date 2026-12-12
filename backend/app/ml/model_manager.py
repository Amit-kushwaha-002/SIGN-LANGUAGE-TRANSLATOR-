"""Model manager for loading trained static and dynamic ISL models safely."""

from __future__ import annotations

import json
import logging
import sys
from pathlib import Path
from typing import Any

import joblib
import numpy as np
from sqlalchemy.orm import Session

from app.core.config import ROOT_DIR, get_settings
from app.database.models import ModelMetadata

if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from ai.inference.predictor import PredictionSmoother  # noqa: E402
from ai.preprocessing.landmarks import (  # noqa: E402
    FRAME_FEATURE_DIM,
    count_detected_hands,
    extract_frame_features,
)
from ai.preprocessing.sequence import extract_sequence_features  # noqa: E402

logger = logging.getLogger("signbridge.ml")

UNAVAILABLE_MODEL_MESSAGE = (
    "Hand tracking is active. Gesture recognition requires a trained ISL model."
)


class ModelManager:
    """Loads available static and dynamic ISL models and serves real-time predictions."""

    def __init__(self) -> None:
        self.static_model: Any = None
        self.static_metadata: dict[str, Any] | None = None
        self.static_available: bool = False

        self.dynamic_model: Any = None
        self.dynamic_metadata: dict[str, Any] | None = None
        self.dynamic_available: bool = False

    def load_models(self) -> None:
        """Attempt to load trained static and dynamic model files from disk."""
        settings = get_settings()
        self._load_static(settings.static_model_path, settings.static_metadata_path)
        self._load_dynamic(settings.dynamic_model_path, settings.dynamic_metadata_path)

    def _load_static(self, model_path: Path, metadata_path: Path) -> None:
        self.static_model = None
        self.static_metadata = None
        self.static_available = False

        if not model_path.is_file() or not metadata_path.is_file():
            logger.info("Static ISL model not found at %s; static recognition disabled.", model_path)
            return

        try:
            meta = json.loads(metadata_path.read_text(encoding="utf-8"))
            labels = meta.get("labels", [])
            if not labels:
                logger.warning("Static metadata has no labels; ignoring model.")
                return
            model = joblib.load(model_path)
            self.static_model = model
            self.static_metadata = meta
            self.static_available = True
            logger.info("Loaded static ISL model with %d classes.", len(labels))
        except Exception as exc:
            logger.exception("Failed loading static ISL model: %s", exc)

    def _load_dynamic(self, model_path: Path, metadata_path: Path) -> None:
        self.dynamic_model = None
        self.dynamic_metadata = None
        self.dynamic_available = False

        if not model_path.is_file() or not metadata_path.is_file():
            logger.info("Dynamic ISL model not found at %s; dynamic recognition disabled.", model_path)
            return

        try:
            meta = json.loads(metadata_path.read_text(encoding="utf-8"))
            labels = meta.get("labels", [])
            if not labels:
                logger.warning("Dynamic metadata has no labels; ignoring model.")
                return
            import tensorflow as tf

            model = tf.keras.models.load_model(model_path)
            self.dynamic_model = model
            self.dynamic_metadata = meta
            self.dynamic_available = True
            logger.info("Loaded dynamic ISL model with %d classes.", len(labels))
        except Exception as exc:
            logger.exception("Failed loading dynamic ISL model: %s", exc)

    def sync_database_metadata(self, db: Session) -> None:
        """Persist actual model availability and evaluation metrics into model_metadata."""
        settings = get_settings()
        specs = [
            (
                "static",
                self.static_available,
                self.static_metadata,
                "ISL Static Gesture Classifier",
                "StandardScaler + RandomForest / SVM",
                FRAME_FEATURE_DIM,
                None,
                str(settings.static_model_path),
            ),
            (
                "dynamic",
                self.dynamic_available,
                self.dynamic_metadata,
                "ISL Dynamic Word Classifier (LSTM/GRU)",
                "Keras Sequential (LSTM/GRU)",
                FRAME_FEATURE_DIM,
                30,
                str(settings.dynamic_model_path),
            ),
        ]

        for key, avail, meta, default_name, default_arch, fdim, seq_len, fpath in specs:
            row = db.query(ModelMetadata).filter(ModelMetadata.model_key == key).first()
            if row is None:
                row = ModelMetadata(
                    model_key=key,
                    model_name=default_name,
                    architecture=default_arch,
                    feature_dim=fdim,
                )
                db.add(row)

            row.is_available = avail
            if avail and meta:
                row.model_name = meta.get("model_name", default_name)
                row.version = meta.get("version", "1.0.0")
                row.architecture = meta.get("architecture", default_arch)
                row.feature_dim = int(meta.get("feature_dim", fdim))
                row.sequence_length = meta.get("sequence_length", seq_len)
                row.labels_json = meta.get("labels", [])
                row.metrics_json = meta.get("metrics")
                row.dataset_info_json = meta.get("dataset_info")
                row.file_path = meta.get("file_path", fpath)
                row.trained_at = meta.get("trained_at")
            else:
                row.version = "0.0.0"
                row.sequence_length = seq_len
                row.labels_json = []
                row.metrics_json = None
                row.dataset_info_json = None
                row.file_path = fpath
                row.trained_at = None

        db.commit()

    def get_status_payload(self) -> dict[str, Any]:
        """Return honest live availability status for all models and hand landmarker."""
        settings = get_settings()
        return {
            "hand_landmarker_available": settings.hand_landmarker_task_path.is_file(),
            "hand_landmarker_path": str(settings.hand_landmarker_task_path.name),
            "static": {
                "available": self.static_available,
                "model_name": (
                    self.static_metadata.get("model_name")
                    if self.static_metadata
                    else "ISL Static Gesture Classifier"
                ),
                "architecture": (
                    self.static_metadata.get("architecture")
                    if self.static_metadata
                    else None
                ),
                "feature_dim": FRAME_FEATURE_DIM,
                "labels": self.static_metadata.get("labels", []) if self.static_metadata else [],
                "metrics": self.static_metadata.get("metrics") if self.static_metadata else None,
                "dataset_info": (
                    self.static_metadata.get("dataset_info") if self.static_metadata else None
                ),
                "trained_at": self.static_metadata.get("trained_at") if self.static_metadata else None,
                "message": "Ready" if self.static_available else UNAVAILABLE_MODEL_MESSAGE,
            },
            "dynamic": {
                "available": self.dynamic_available,
                "model_name": (
                    self.dynamic_metadata.get("model_name")
                    if self.dynamic_metadata
                    else "ISL Dynamic Word Classifier (LSTM/GRU)"
                ),
                "architecture": (
                    self.dynamic_metadata.get("architecture")
                    if self.dynamic_metadata
                    else None
                ),
                "feature_dim": FRAME_FEATURE_DIM,
                "sequence_length": (
                    self.dynamic_metadata.get("sequence_length", 30)
                    if self.dynamic_metadata
                    else 30
                ),
                "labels": self.dynamic_metadata.get("labels", []) if self.dynamic_metadata else [],
                "metrics": self.dynamic_metadata.get("metrics") if self.dynamic_metadata else None,
                "dataset_info": (
                    self.dynamic_metadata.get("dataset_info") if self.dynamic_metadata else None
                ),
                "trained_at": self.dynamic_metadata.get("trained_at") if self.dynamic_metadata else None,
                "message": "Ready" if self.dynamic_available else UNAVAILABLE_MODEL_MESSAGE,
            },
        }

    def predict_static(
        self,
        hands_payload: list[dict[str, Any]],
        confidence_threshold: float = 0.70,
        cooldown_ms: int = 900,
        smoother: PredictionSmoother | None = None,
    ) -> dict[str, Any]:
        """Run static inference on extracted hand landmarks."""
        feat = extract_frame_features(hands_payload)
        detected_hands = count_detected_hands(feat)

        if detected_hands == 0:
            if smoother is not None:
                smoother.reset()
            return {
                "model_available": self.static_available,
                "model_type": "static",
                "detected_hands": 0,
                "label": None,
                "confidence": 0.0,
                "is_confirmed": False,
                "is_unknown": False,
                "status_message": "No hands detected in frame.",
                "top_candidates": [],
            }

        if not self.static_available or self.static_model is None:
            return {
                "model_available": False,
                "model_type": "static",
                "detected_hands": detected_hands,
                "label": None,
                "confidence": 0.0,
                "is_confirmed": False,
                "is_unknown": False,
                "status_message": UNAVAILABLE_MODEL_MESSAGE,
                "top_candidates": [],
            }

        x = feat.reshape(1, -1)
        if hasattr(self.static_model, "predict_proba"):
            probs = self.static_model.predict_proba(x)[0]
            classes = list(self.static_model.classes_)
        else:
            pred = self.static_model.predict(x)[0]
            classes = list(self.static_metadata.get("labels", [str(pred)]))
            probs = np.array([1.0 if str(c) == str(pred) else 0.0 for c in classes], dtype=float)

        order = np.argsort(probs)[::-1]
        top_idx = int(order[0])
        raw_label = str(classes[top_idx])
        raw_conf = float(probs[top_idx])
        top_candidates = [
            {"label": str(classes[int(i)]), "confidence": round(float(probs[int(i)]), 4)}
            for i in order[:3]
        ]

        if smoother is not None:
            decision = smoother.update(
                raw_label,
                raw_conf,
                confidence_threshold=confidence_threshold,
                cooldown_ms=cooldown_ms,
            )
            return {
                "model_available": True,
                "model_type": "static",
                "detected_hands": detected_hands,
                "label": decision.label,
                "confidence": round(decision.confidence, 4),
                "is_confirmed": decision.is_confirmed,
                "is_unknown": decision.is_unknown,
                "status_message": (
                    "Unknown gesture (below confidence threshold)."
                    if decision.is_unknown
                    else ("Confirmed" if decision.is_confirmed else f"Tracking ({decision.reason})")
                ),
                "top_candidates": top_candidates,
            }

        is_unknown = raw_conf < confidence_threshold
        return {
            "model_available": True,
            "model_type": "static",
            "detected_hands": detected_hands,
            "label": None if is_unknown else raw_label,
            "confidence": round(raw_conf, 4),
            "is_confirmed": not is_unknown,
            "is_unknown": is_unknown,
            "status_message": (
                "Unknown gesture (below confidence threshold)." if is_unknown else "Recognized"
            ),
            "top_candidates": top_candidates,
        }

    def predict_dynamic(
        self,
        sequence_frames: list[list[dict[str, Any]]],
        confidence_threshold: float = 0.70,
    ) -> dict[str, Any]:
        """Run temporal sequence inference for dynamic ISL signs."""
        if not self.dynamic_available or self.dynamic_model is None or not self.dynamic_metadata:
            detected_any = any(len(frame) > 0 for frame in sequence_frames)
            return {
                "model_available": False,
                "model_type": "dynamic",
                "detected_hands": 1 if detected_any else 0,
                "label": None,
                "confidence": 0.0,
                "is_confirmed": False,
                "is_unknown": False,
                "status_message": UNAVAILABLE_MODEL_MESSAGE,
                "top_candidates": [],
            }

        seq_len = int(self.dynamic_metadata.get("sequence_length", 30))
        seq = extract_sequence_features(sequence_frames, target_length=seq_len)
        batch = np.expand_dims(seq, axis=0)
        probs = self.dynamic_model.predict(batch, verbose=0)[0]
        labels: list[str] = list(self.dynamic_metadata.get("labels", []))
        order = np.argsort(probs)[::-1]
        top_idx = int(order[0])
        raw_label = str(labels[top_idx])
        raw_conf = float(probs[top_idx])
        is_unknown = raw_conf < confidence_threshold

        top_candidates = [
            {"label": str(labels[int(i)]), "confidence": round(float(probs[int(i)]), 4)}
            for i in order[:3]
        ]
        return {
            "model_available": True,
            "model_type": "dynamic",
            "detected_hands": 1,
            "label": None if is_unknown else raw_label,
            "confidence": round(raw_conf, 4),
            "is_confirmed": not is_unknown,
            "is_unknown": is_unknown,
            "status_message": (
                "Unknown gesture (below confidence threshold)." if is_unknown else "Recognized"
            ),
            "top_candidates": top_candidates,
        }


model_manager = ModelManager()
