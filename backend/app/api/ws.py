"""WebSocket endpoint for low-latency real-time landmark inference."""

from __future__ import annotations

import json
import logging

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from ai.inference.predictor import PredictionSmoother
from app.core.config import get_settings
from app.ml.model_manager import model_manager
from app.schemas.inference import DynamicPredictRequest, StaticPredictRequest

router = APIRouter(tags=["WebSocket"])
logger = logging.getLogger("signbridge.ws")


@router.websocket("/ws/recognition")
async def recognition_websocket(websocket: WebSocket) -> None:
    """Stream extracted hand landmarks from browser MediaPipe to backend ML inference."""
    settings = get_settings()
    await websocket.accept()
    smoother = PredictionSmoother(window_size=5, min_consensus=3)

    await websocket.send_json(
        {
            "type": "status",
            "models": model_manager.get_status_payload(),
        }
    )

    try:
        while True:
            raw_text = await websocket.receive_text()
            if len(raw_text.encode("utf-8")) > settings.max_ws_message_bytes:
                await websocket.send_json(
                    {
                        "type": "error",
                        "detail": "WebSocket payload exceeds maximum allowed size.",
                    }
                )
                continue

            try:
                data = json.loads(raw_text)
            except json.JSONDecodeError:
                await websocket.send_json({"type": "error", "detail": "Invalid JSON message."})
                continue

            msg_type = data.get("type", "static")
            if msg_type == "ping":
                await websocket.send_json({"type": "pong"})
                continue

            if msg_type == "reset":
                smoother.reset()
                await websocket.send_json({"type": "reset_ack"})
                continue

            if msg_type == "static":
                try:
                    req = StaticPredictRequest(
                        hands=data.get("hands", []),
                        confidence_threshold=float(data.get("confidence_threshold", 0.70)),
                        cooldown_ms=int(data.get("cooldown_ms", 900)),
                        use_smoothing=bool(data.get("use_smoothing", True)),
                    )
                    res = model_manager.predict_static(
                        [h.model_dump() for h in req.hands],
                        confidence_threshold=req.confidence_threshold,
                        cooldown_ms=req.cooldown_ms,
                        smoother=smoother if req.use_smoothing else None,
                    )
                    await websocket.send_json({"type": "prediction", **res})
                except Exception as exc:
                    await websocket.send_json({"type": "error", "detail": str(exc)})
                continue

            if msg_type == "dynamic":
                try:
                    req_dyn = DynamicPredictRequest(
                        frames=data.get("frames", []),
                        confidence_threshold=float(data.get("confidence_threshold", 0.70)),
                    )
                    res = model_manager.predict_dynamic(
                        [[h.model_dump() for h in f] for f in req_dyn.frames],
                        confidence_threshold=req_dyn.confidence_threshold,
                    )
                    await websocket.send_json({"type": "prediction", **res})
                except Exception as exc:
                    await websocket.send_json({"type": "error", "detail": str(exc)})
                continue

            await websocket.send_json(
                {"type": "error", "detail": f"Unsupported message type '{msg_type}'."}
            )
    except WebSocketDisconnect:
        logger.debug("WebSocket recognition client disconnected.")
