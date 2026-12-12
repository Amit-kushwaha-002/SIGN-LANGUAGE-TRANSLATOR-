"""Temporal prediction smoothing and cooldown management."""

from __future__ import annotations

import time
from collections import Counter, deque
from dataclasses import dataclass


@dataclass
class SmoothedDecision:
    label: str | None
    confidence: float
    is_confirmed: bool
    is_unknown: bool
    reason: str


class PredictionSmoother:
    """Smooth frame-by-frame predictions and prevent rapid duplicate triggers."""

    def __init__(
        self,
        window_size: int = 5,
        min_consensus: int = 3,
        confidence_threshold: float = 0.70,
        cooldown_ms: int = 900,
    ) -> None:
        self.window_size = max(1, window_size)
        self.min_consensus = max(1, min(min_consensus, self.window_size))
        self.confidence_threshold = confidence_threshold
        self.cooldown_ms = max(0, cooldown_ms)
        self._history: deque[tuple[str, float]] = deque(maxlen=self.window_size)
        self._last_confirmed_label: str | None = None
        self._last_confirmed_ts: float = 0.0

    def reset(self) -> None:
        """Reset smoothing window and duplicate lock (e.g. when hands leave frame)."""
        self._history.clear()
        self._last_confirmed_label = None

    def update(
        self,
        raw_label: str | None,
        confidence: float,
        confidence_threshold: float | None = None,
        cooldown_ms: int | None = None,
    ) -> SmoothedDecision:
        """Push a raw prediction and return whether a stable sign is confirmed."""
        threshold = (
            confidence_threshold
            if confidence_threshold is not None
            else self.confidence_threshold
        )
        cooldown = cooldown_ms if cooldown_ms is not None else self.cooldown_ms

        if raw_label is None or confidence < threshold:
            self._history.append(("__UNKNOWN__", confidence))
            return SmoothedDecision(
                label=None,
                confidence=confidence,
                is_confirmed=False,
                is_unknown=True,
                reason="below_threshold",
            )

        self._history.append((raw_label, confidence))
        counts = Counter(lbl for lbl, _ in self._history if lbl != "__UNKNOWN__")
        if not counts:
            return SmoothedDecision(
                label=None,
                confidence=confidence,
                is_confirmed=False,
                is_unknown=True,
                reason="insufficient_known_frames",
            )

        top_label, top_count = counts.most_common(1)[0]
        matching_confs = [c for lbl, c in self._history if lbl == top_label]
        avg_conf = sum(matching_confs) / len(matching_confs)

        if top_count < self.min_consensus:
            return SmoothedDecision(
                label=top_label,
                confidence=avg_conf,
                is_confirmed=False,
                is_unknown=False,
                reason="stabilizing",
            )

        now_ms = time.monotonic() * 1000.0
        if (
            top_label == self._last_confirmed_label
            and (now_ms - self._last_confirmed_ts) < cooldown
        ):
            return SmoothedDecision(
                label=top_label,
                confidence=avg_conf,
                is_confirmed=False,
                is_unknown=False,
                reason="cooldown_active",
            )

        self._last_confirmed_label = top_label
        self._last_confirmed_ts = now_ms
        return SmoothedDecision(
            label=top_label,
            confidence=avg_conf,
            is_confirmed=True,
            is_unknown=False,
            reason="confirmed",
        )
