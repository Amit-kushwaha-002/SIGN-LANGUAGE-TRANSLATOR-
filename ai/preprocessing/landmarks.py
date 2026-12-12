"""Handedness-aware two-hand MediaPipe landmark normalization and validation.

Canonical feature vector per frame (128 floats):
- [0:63]:   Normalized Left hand (21 landmarks * [x, y, z])
- [63:126]: Normalized Right hand (21 landmarks * [x, y, z])
- [126]:    has_left flag (1.0 or 0.0)
- [127]:    has_right flag (1.0 or 0.0)
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Sequence

import numpy as np

NUM_LANDMARKS = 21
COORDS_PER_LANDMARK = 3
HAND_VECTOR_DIM = NUM_LANDMARKS * COORDS_PER_LANDMARK  # 63
FRAME_FEATURE_DIM = HAND_VECTOR_DIM * 2 + 2  # 128


@dataclass
class HandInput:
    """Normalized representation of a detected hand from MediaPipe Tasks API."""

    handedness: str  # "Left" or "Right"
    landmarks: np.ndarray  # shape (21, 3)


def normalize_single_hand(landmarks: Sequence[Sequence[float]] | np.ndarray) -> np.ndarray:
    """Translate landmarks relative to wrist (index 0) and scale by palm span.

    Using wrist translation + palm span scaling (distance from wrist 0 to middle
    MCP 9, falling back to max L2 distance) makes static and dynamic classifiers
    invariant to camera distance and position in the frame.
    """
    arr = np.asarray(landmarks, dtype=np.float32)
    if arr.shape != (NUM_LANDMARKS, COORDS_PER_LANDMARK):
        raise ValueError(
            f"Expected hand landmarks shape ({NUM_LANDMARKS}, {COORDS_PER_LANDMARK}), got {arr.shape}"
        )
    if not np.all(np.isfinite(arr)):
        raise ValueError("Landmarks contain non-finite values (NaN or Inf).")

    wrist = arr[0:1, :]
    centered = arr - wrist

    # Landmark 9 is the middle finger MCP joint — stable anchor for palm size.
    palm_span = float(np.linalg.norm(centered[9]))
    if palm_span < 1e-5:
        norms = np.linalg.norm(centered, axis=1)
        palm_span = float(np.max(norms))
    if palm_span < 1e-5:
        palm_span = 1.0

    normalized = centered / palm_span
    return normalized.reshape(-1).astype(np.float32)


def parse_hands_payload(hands_payload: Sequence[dict[str, Any]]) -> list[HandInput]:
    """Parse JSON-serialized hands list from frontend or dataset files."""
    parsed: list[HandInput] = []
    if len(hands_payload) > 2:
        raise ValueError("At most two hands per frame are supported.")

    for item in hands_payload:
        raw_handedness = str(item.get("handedness", "Right")).strip().capitalize()
        handedness = "Left" if raw_handedness.startswith("L") else "Right"
        raw_landmarks = item.get("landmarks")
        if not isinstance(raw_landmarks, Sequence) or len(raw_landmarks) != NUM_LANDMARKS:
            raise ValueError(f"Each hand must contain exactly {NUM_LANDMARKS} landmarks.")

        coords: list[list[float]] = []
        for lm in raw_landmarks:
            if isinstance(lm, dict):
                coords.append([float(lm["x"]), float(lm["y"]), float(lm.get("z", 0.0))])
            elif isinstance(lm, Sequence) and len(lm) >= 2:
                z = float(lm[2]) if len(lm) >= 3 else 0.0
                coords.append([float(lm[0]), float(lm[1]), z])
            else:
                raise ValueError("Invalid landmark format; expected {x, y, z} or [x, y, z].")

        arr = np.asarray(coords, dtype=np.float32)
        if not np.all(np.isfinite(arr)):
            raise ValueError("Landmarks contain NaN or Inf values.")
        parsed.append(HandInput(handedness=handedness, landmarks=arr))

    return parsed


def extract_frame_features(hands_payload: Sequence[dict[str, Any]]) -> np.ndarray:
    """Build canonical 128-dim handedness-aware feature vector from 0..2 hands."""
    left_vec = np.zeros(HAND_VECTOR_DIM, dtype=np.float32)
    right_vec = np.zeros(HAND_VECTOR_DIM, dtype=np.float32)
    has_left = 0.0
    has_right = 0.0

    hands = parse_hands_payload(hands_payload)
    for hand in hands:
        norm = normalize_single_hand(hand.landmarks)
        if hand.handedness == "Left" and has_left == 0.0:
            left_vec = norm
            has_left = 1.0
        elif hand.handedness == "Right" and has_right == 0.0:
            right_vec = norm
            has_right = 1.0
        else:
            # If MediaPipe reported duplicate handedness labels, assign to the empty slot.
            if has_left == 0.0:
                left_vec = norm
                has_left = 1.0
            elif has_right == 0.0:
                right_vec = norm
                has_right = 1.0

    return np.concatenate(
        [left_vec, right_vec, np.array([has_left, has_right], dtype=np.float32)]
    )


def count_detected_hands(feature_vector: np.ndarray) -> int:
    """Return number of hands present in a canonical 128-dim vector."""
    if feature_vector.shape[-1] != FRAME_FEATURE_DIM:
        raise ValueError(f"Expected feature vector of dim {FRAME_FEATURE_DIM}")
    return int(round(float(feature_vector[-2]))) + int(round(float(feature_vector[-1])))
