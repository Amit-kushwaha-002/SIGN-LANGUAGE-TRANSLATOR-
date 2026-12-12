"""Sequence preprocessing utilities for dynamic temporal gesture models."""

from __future__ import annotations

from typing import Any, Sequence

import numpy as np

from ai.preprocessing.landmarks import FRAME_FEATURE_DIM, extract_frame_features


def resample_or_pad_sequence(
    frames: np.ndarray,
    target_length: int = 30,
    mode: str = "resample",
) -> np.ndarray:
    """Normalize a variable-length (T, F) sequence to (target_length, F).

    Args:
        frames: 2D array of shape (T, F).
        target_length: Target number of timesteps (typically 30..60).
        mode: 'resample' (linear temporal resampling) or 'pad' (truncate/zero-pad).
    """
    if frames.ndim != 2:
        raise ValueError(f"Expected 2D sequence array, got shape {frames.shape}")
    if frames.shape[0] == 0:
        raise ValueError("Sequence cannot be empty.")
    if target_length < 2:
        raise ValueError("target_length must be >= 2.")

    t_len, feat_dim = frames.shape
    if t_len == target_length:
        return frames.astype(np.float32)

    if mode == "pad":
        if t_len > target_length:
            return frames[:target_length].astype(np.float32)
        out = np.zeros((target_length, feat_dim), dtype=np.float32)
        out[:t_len] = frames
        return out

    # Linear temporal resampling preserves start-to-end gesture dynamics cleanly.
    src_idx = np.linspace(0, t_len - 1, num=t_len, dtype=np.float32)
    dst_idx = np.linspace(0, t_len - 1, num=target_length, dtype=np.float32)
    out = np.empty((target_length, feat_dim), dtype=np.float32)
    for col in range(feat_dim):
        out[:, col] = np.interp(dst_idx, src_idx, frames[:, col])
    return out


def extract_sequence_features(
    sequence_frames: Sequence[Sequence[dict[str, Any]]],
    target_length: int = 30,
    mode: str = "resample",
) -> np.ndarray:
    """Convert raw multi-frame hand payloads into shape (target_length, 128)."""
    if not sequence_frames:
        raise ValueError("Sequence must contain at least one frame.")
    frame_vecs = [extract_frame_features(frame_hands) for frame_hands in sequence_frames]
    stacked = np.stack(frame_vecs, axis=0)
    if float(np.sum(stacked[:, -2:])) <= 0.0:
        raise ValueError("Sequence contains no detected hands in any frame.")
    return resample_or_pad_sequence(stacked, target_length=target_length, mode=mode)


def validate_sequence_array(seq: np.ndarray, expected_dim: int = FRAME_FEATURE_DIM) -> bool:
    """Return True if sequence array is finite and contains at least one hand frame."""
    if seq.ndim != 2 or seq.shape[1] != expected_dim:
        return False
    if not np.all(np.isfinite(seq)):
        return False
    return float(np.sum(seq[:, -2:])) > 0.0
