"""AI pipeline tests covering landmarks, sequence preprocessing, training, and smoothing."""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np

from ai.inference.predictor import PredictionSmoother
from ai.preprocessing.landmarks import (
    FRAME_FEATURE_DIM,
    count_detected_hands,
    extract_frame_features,
)
from ai.preprocessing.sequence import extract_sequence_features, resample_or_pad_sequence
from ai.preprocessing.validate_dataset import validate_dynamic_dataset, validate_static_dataset
from ai.training.train_dynamic import train_dynamic_model
from ai.training.train_static import train_static_model


def _make_hand(handedness: str = "Right", offset: float = 0.0) -> dict:
    landmarks = []
    for i in range(21):
        landmarks.append(
            {
                "x": 0.2 + offset + i * 0.01,
                "y": 0.3 + offset + (i % 5) * 0.02,
                "z": -0.01 * i,
            }
        )
    return {"handedness": handedness, "landmarks": landmarks}


def test_landmark_feature_dimensions_and_two_hands():
    single = extract_frame_features([_make_hand("Right")])
    assert single.shape == (FRAME_FEATURE_DIM,)
    assert count_detected_hands(single) == 1
    assert single[-2] == 0.0 and single[-1] == 1.0

    both = extract_frame_features([_make_hand("Left"), _make_hand("Right")])
    assert both.shape == (FRAME_FEATURE_DIM,)
    assert count_detected_hands(both) == 2
    assert both[-2] == 1.0 and both[-1] == 1.0


def test_missing_hands_feature_vector():
    empty = extract_frame_features([])
    assert empty.shape == (FRAME_FEATURE_DIM,)
    assert count_detected_hands(empty) == 0
    assert float(np.sum(np.abs(empty))) == 0.0


def test_sequence_resampling_and_padding():
    raw_frames = [[_make_hand("Right", offset=i * 0.005)] for i in range(12)]
    seq = extract_sequence_features(raw_frames, target_length=30, mode="resample")
    assert seq.shape == (30, FRAME_FEATURE_DIM)
    assert np.all(np.isfinite(seq))

    padded = resample_or_pad_sequence(seq[:10], target_length=30, mode="pad")
    assert padded.shape == (30, FRAME_FEATURE_DIM)
    assert float(np.sum(np.abs(padded[15]))) == 0.0


def test_prediction_smoother_and_cooldown():
    smoother = PredictionSmoother(
        window_size=5, min_consensus=3, confidence_threshold=0.7, cooldown_ms=60000
    )
    assert smoother.update("A", 0.5).is_unknown is True
    assert smoother.update("A", 0.9).is_confirmed is False
    assert smoother.update("A", 0.9).is_confirmed is False
    d3 = smoother.update("A", 0.9)
    assert d3.is_confirmed is True
    assert d3.label == "A"
    # Immediate duplicate should be suppressed by cooldown
    d4 = smoother.update("A", 0.92)
    assert d4.is_confirmed is False
    assert d4.reason == "cooldown_active"


def test_static_dataset_validation_and_training(tmp_path: Path):
    data_dir = tmp_path / "static_data"
    for signer in ("signer_1", "signer_2"):
        s_dir = data_dir / signer / "sess_1"
        s_dir.mkdir(parents=True)
        for label, offset in (("A", 0.0), ("B", 0.25)):
            fp = s_dir / f"{label}.jsonl"
            with fp.open("w", encoding="utf-8") as fh:
                for sample_i in range(12):
                    rec = {
                        "label": label,
                        "signer_id": signer,
                        "session_id": "sess_1",
                        "hands": [
                            {
                                "handedness": "Right",
                                "landmarks": [
                                    {
                                        "x": 0.2 + (0.01 * j if label == "A" else -0.01 * j),
                                        "y": 0.3 + offset + 0.002 * sample_i,
                                        "z": 0.0,
                                    }
                                    for j in range(21)
                                ],
                            }
                        ],
                    }
                    fh.write(json.dumps(rec) + "\n")

    report = validate_static_dataset(data_dir)
    assert report["is_valid"] is True
    assert report["num_classes"] == 2
    assert report["valid_records"] == 48

    model_out = tmp_path / "static.joblib"
    meta_out = tmp_path / "static_meta.json"
    meta = train_static_model(data_dir, model_out, meta_out, model_type="rf")
    assert model_out.is_file()
    assert meta_out.is_file()
    assert meta["metrics"]["evaluated_on"] == "held_out_test_split"
    assert meta["metrics"]["split_strategy"] == "group_signer_session"
    assert 0.0 <= meta["metrics"]["accuracy"] <= 1.0


def test_dynamic_dataset_validation(tmp_path: Path):
    dyn_dir = tmp_path / "dynamic_data" / "signer_1" / "sess_1" / "hello"
    dyn_dir.mkdir(parents=True)
    seq_payload = {
        "label": "Hello",
        "signer_id": "signer_1",
        "session_id": "sess_1",
        "frames": [[_make_hand("Right", offset=0.01 * i)] for i in range(15)],
    }
    (dyn_dir / "seq_1.json").write_text(json.dumps(seq_payload), encoding="utf-8")
    (dyn_dir.parent / "yes").mkdir(parents=True)
    seq_payload_2 = {
        "label": "Yes",
        "signer_id": "signer_1",
        "session_id": "sess_1",
        "frames": [[_make_hand("Left", offset=0.02 * i)] for i in range(15)],
    }
    (dyn_dir.parent / "yes" / "seq_2.json").write_text(json.dumps(seq_payload_2), encoding="utf-8")

    report = validate_dynamic_dataset(tmp_path / "dynamic_data", sequence_length=30)
    assert report["is_valid"] is True
    assert report["num_classes"] == 2


def test_dynamic_lstm_training_end_to_end(tmp_path: Path):
    dyn_root = tmp_path / "dyn_train"
    for signer in ("s1", "s2"):
        for label, base in (("Hello", 0.1), ("Yes", 0.4)):
            lbl_dir = dyn_root / signer / "sess_1" / label.lower()
            lbl_dir.mkdir(parents=True)
            for idx in range(4):
                payload = {
                    "label": label,
                    "signer_id": signer,
                    "session_id": "sess_1",
                    "frames": [
                        [_make_hand("Right", offset=base + 0.005 * f + 0.001 * idx)]
                        for f in range(12)
                    ],
                }
                (lbl_dir / f"seq_{idx}.json").write_text(json.dumps(payload), encoding="utf-8")

    model_out = tmp_path / "dynamic.keras"
    meta_out = tmp_path / "dynamic_meta.json"
    meta = train_dynamic_model(
        dataset_dir=dyn_root,
        model_out=model_out,
        metadata_out=meta_out,
        sequence_length=12,
        rnn_type="lstm",
        epochs=2,
        batch_size=4,
    )
    assert model_out.is_file()
    assert meta_out.is_file()
    assert meta["metrics"]["evaluated_on"] == "held_out_test_split"
    assert 0.0 <= meta["metrics"]["accuracy"] <= 1.0
