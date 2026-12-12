"""Dataset validation for static and dynamic ISL landmark datasets."""

from __future__ import annotations

import argparse
import json
from collections import Counter
from pathlib import Path
from typing import Any

import numpy as np

from ai.preprocessing.landmarks import FRAME_FEATURE_DIM, count_detected_hands, extract_frame_features
from ai.preprocessing.sequence import extract_sequence_features


def validate_static_dataset(dataset_dir: Path) -> dict[str, Any]:
    """Validate static JSONL samples in dataset_dir."""
    jsonl_files = sorted(dataset_dir.rglob("*.jsonl"))
    total_records = 0
    valid_records = 0
    invalid_records = 0
    label_counts: Counter[str] = Counter()
    signer_counts: Counter[str] = Counter()
    session_counts: Counter[str] = Counter()
    errors: list[str] = []

    for fp in jsonl_files:
        with fp.open("r", encoding="utf-8") as fh:
            for line_no, raw in enumerate(fh, start=1):
                line = raw.strip()
                if not line:
                    continue
                total_records += 1
                try:
                    record = json.loads(line)
                    label = str(record["label"]).strip()
                    if not label:
                        raise ValueError("Empty label")
                    hands = record.get("hands", [])
                    vec = extract_frame_features(hands)
                    if count_detected_hands(vec) == 0:
                        raise ValueError("No hands detected in sample")
                    valid_records += 1
                    label_counts[label] += 1
                    signer_counts[str(record.get("signer_id", "unknown"))] += 1
                    session_counts[str(record.get("session_id", "unknown"))] += 1
                except Exception as exc:
                    invalid_records += 1
                    if len(errors) < 25:
                        errors.append(f"{fp.name}:{line_no}: {exc}")

    return {
        "dataset_type": "static",
        "dataset_dir": str(dataset_dir),
        "files_scanned": len(jsonl_files),
        "total_records": total_records,
        "valid_records": valid_records,
        "invalid_records": invalid_records,
        "num_classes": len(label_counts),
        "class_distribution": dict(sorted(label_counts.items())),
        "signers": dict(sorted(signer_counts.items())),
        "sessions": dict(sorted(session_counts.items())),
        "feature_dim": FRAME_FEATURE_DIM,
        "sample_errors": errors,
        "is_valid": valid_records > 0 and len(label_counts) >= 2,
    }


def validate_dynamic_dataset(dataset_dir: Path, sequence_length: int = 30) -> dict[str, Any]:
    """Validate dynamic sequence JSON files in dataset_dir."""
    json_files = sorted(dataset_dir.rglob("*.json"))
    total_records = 0
    valid_records = 0
    invalid_records = 0
    label_counts: Counter[str] = Counter()
    signer_counts: Counter[str] = Counter()
    session_counts: Counter[str] = Counter()
    frame_lengths: list[int] = []
    errors: list[str] = []

    for fp in json_files:
        total_records += 1
        try:
            record = json.loads(fp.read_text(encoding="utf-8"))
            label = str(record["label"]).strip()
            if not label:
                raise ValueError("Empty label")
            frames = record.get("frames", [])
            if len(frames) < 5:
                raise ValueError(f"Sequence too short ({len(frames)} frames; min 5)")
            seq = extract_sequence_features(frames, target_length=sequence_length)
            if not np.all(np.isfinite(seq)):
                raise ValueError("Non-finite sequence values")
            valid_records += 1
            frame_lengths.append(len(frames))
            label_counts[label] += 1
            signer_counts[str(record.get("signer_id", "unknown"))] += 1
            session_counts[str(record.get("session_id", "unknown"))] += 1
        except Exception as exc:
            invalid_records += 1
            if len(errors) < 25:
                errors.append(f"{fp.name}: {exc}")

    return {
        "dataset_type": "dynamic",
        "dataset_dir": str(dataset_dir),
        "files_scanned": len(json_files),
        "total_records": total_records,
        "valid_records": valid_records,
        "invalid_records": invalid_records,
        "num_classes": len(label_counts),
        "class_distribution": dict(sorted(label_counts.items())),
        "signers": dict(sorted(signer_counts.items())),
        "sessions": dict(sorted(session_counts.items())),
        "min_raw_frames": min(frame_lengths) if frame_lengths else 0,
        "max_raw_frames": max(frame_lengths) if frame_lengths else 0,
        "target_sequence_length": sequence_length,
        "sample_errors": errors,
        "is_valid": valid_records > 0 and len(label_counts) >= 2,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Validate SignBridge AI datasets.")
    parser.add_argument("--type", choices=["static", "dynamic"], required=True)
    parser.add_argument("--data-dir", type=Path, required=True)
    parser.add_argument("--sequence-length", type=int, default=30)
    args = parser.parse_args()

    if args.type == "static":
        report = validate_static_dataset(args.data_dir)
    else:
        report = validate_dynamic_dataset(args.data_dir, sequence_length=args.sequence_length)

    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
