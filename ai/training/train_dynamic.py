"""Train dynamic temporal ISL word classifier (LSTM or GRU) with TensorFlow/Keras."""

from __future__ import annotations

import argparse
import json
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)
from sklearn.model_selection import GroupShuffleSplit, StratifiedShuffleSplit

from ai.preprocessing.landmarks import FRAME_FEATURE_DIM
from ai.preprocessing.sequence import extract_sequence_features, validate_sequence_array


def load_dynamic_records(
    dataset_dir: Path, sequence_length: int = 30
) -> tuple[np.ndarray, np.ndarray, np.ndarray, dict[str, Any]]:
    """Load and validate sequence JSON files into (N, T, 128)."""
    sequences: list[np.ndarray] = []
    labels: list[str] = []
    groups: list[str] = []
    rejected = 0

    for fp in sorted(dataset_dir.rglob("*.json")):
        try:
            rec = json.loads(fp.read_text(encoding="utf-8"))
            label = str(rec["label"]).strip()
            if not label:
                rejected += 1
                continue
            seq = extract_sequence_features(rec.get("frames", []), target_length=sequence_length)
            if not validate_sequence_array(seq, FRAME_FEATURE_DIM):
                rejected += 1
                continue
            signer = str(rec.get("signer_id", "default"))
            session = str(rec.get("session_id", "default"))
            sequences.append(seq)
            labels.append(label)
            groups.append(f"{signer}:{session}")
        except Exception:
            rejected += 1

    if not sequences:
        raise ValueError(f"No valid dynamic sequences found in {dataset_dir}")

    x = np.stack(sequences, axis=0).astype(np.float32)
    y = np.asarray(labels)
    g = np.asarray(groups)
    info = {
        "valid_sequences": int(len(y)),
        "rejected_sequences": int(rejected),
        "unique_groups": int(len(np.unique(g))),
        "classes": sorted(np.unique(y).tolist()),
        "sequence_length": sequence_length,
    }
    return x, y, g, info


def train_dynamic_model(
    dataset_dir: Path,
    model_out: Path,
    metadata_out: Path,
    sequence_length: int = 30,
    rnn_type: str = "lstm",
    epochs: int = 40,
    batch_size: int = 16,
    test_size: float = 0.2,
    random_state: int = 42,
) -> dict[str, Any]:
    """Train, evaluate on held-out data, and export Keras temporal gesture model."""
    os.environ.setdefault("KERAS_HOME", str(Path.cwd() / ".keras_cache"))
    import tensorflow as tf  # Imported lazily to keep startup lightweight when unused.

    tf.keras.utils.set_random_seed(random_state)

    x, y_str, groups, dataset_info = load_dynamic_records(
        dataset_dir, sequence_length=sequence_length
    )
    classes = sorted(np.unique(y_str).tolist())
    if len(classes) < 2:
        raise ValueError("Dynamic training requires at least 2 distinct sign classes.")

    label_to_idx = {lbl: idx for idx, lbl in enumerate(classes)}
    y_idx = np.asarray([label_to_idx[lbl] for lbl in y_str], dtype=np.int32)

    unique_groups = np.unique(groups)
    split_strategy = "stratified_sample"
    if len(unique_groups) >= 2:
        splitter = GroupShuffleSplit(n_splits=1, test_size=test_size, random_state=random_state)
        tr_idx, te_idx = next(splitter.split(x, y_idx, groups))
        if len(np.unique(y_idx[tr_idx])) == len(classes):
            split_strategy = "group_signer_session"
        else:
            splitter_s = StratifiedShuffleSplit(
                n_splits=1, test_size=test_size, random_state=random_state
            )
            tr_idx, te_idx = next(splitter_s.split(x, y_idx))
    else:
        splitter_s = StratifiedShuffleSplit(
            n_splits=1, test_size=test_size, random_state=random_state
        )
        tr_idx, te_idx = next(splitter_s.split(x, y_idx))

    x_train, x_test = x[tr_idx], x[te_idx]
    y_train, y_test = y_idx[tr_idx], y_idx[te_idx]

    rnn_layer_cls = tf.keras.layers.GRU if rnn_type == "gru" else tf.keras.layers.LSTM
    arch_name = f"Keras Sequential ({rnn_type.upper()})"

    model = tf.keras.Sequential(
        [
            tf.keras.layers.Input(shape=(sequence_length, FRAME_FEATURE_DIM)),
            tf.keras.layers.Masking(mask_value=0.0),
            rnn_layer_cls(96, return_sequences=True),
            tf.keras.layers.Dropout(0.3),
            rnn_layer_cls(64, return_sequences=False),
            tf.keras.layers.Dropout(0.3),
            tf.keras.layers.Dense(64, activation="relu"),
            tf.keras.layers.Dense(len(classes), activation="softmax"),
        ]
    )
    model.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate=1e-3),
        loss="sparse_categorical_crossentropy",
        metrics=["accuracy"],
    )

    callbacks = [
        tf.keras.callbacks.EarlyStopping(
            monitor="val_loss" if len(x_train) >= 10 else "loss",
            patience=8,
            restore_best_weights=True,
        )
    ]

    val_split = 0.15 if len(x_train) >= 10 else 0.0
    model.fit(
        x_train,
        y_train,
        epochs=epochs,
        batch_size=min(batch_size, max(1, len(x_train))),
        validation_split=val_split,
        callbacks=callbacks,
        verbose=1,
    )

    probs = model.predict(x_test, verbose=0)
    y_pred = np.argmax(probs, axis=1)

    acc = float(accuracy_score(y_test, y_pred))
    precision_w = float(precision_score(y_test, y_pred, average="weighted", zero_division=0))
    recall_w = float(recall_score(y_test, y_pred, average="weighted", zero_division=0))
    f1_w = float(f1_score(y_test, y_pred, average="weighted", zero_division=0))
    cm = confusion_matrix(y_test, y_pred, labels=list(range(len(classes)))).tolist()
    y_test_labels = [classes[i] for i in y_test]
    y_pred_labels = [classes[i] for i in y_pred]
    per_class = classification_report(
        y_test_labels, y_pred_labels, labels=classes, output_dict=True, zero_division=0
    )

    model_out.parent.mkdir(parents=True, exist_ok=True)
    metadata_out.parent.mkdir(parents=True, exist_ok=True)
    model.save(model_out)

    trained_at = datetime.now(timezone.utc).isoformat()
    metadata: dict[str, Any] = {
        "model_key": "dynamic",
        "model_name": f"ISL Dynamic Word Classifier ({rnn_type.upper()})",
        "version": "1.0.0",
        "architecture": arch_name,
        "feature_dim": FRAME_FEATURE_DIM,
        "sequence_length": sequence_length,
        "labels": classes,
        "metrics": {
            "evaluated_on": "held_out_test_split",
            "split_strategy": split_strategy,
            "train_samples": int(len(y_train)),
            "test_samples": int(len(y_test)),
            "accuracy": round(acc, 4),
            "precision_weighted": round(precision_w, 4),
            "recall_weighted": round(recall_w, 4),
            "f1_weighted": round(f1_w, 4),
            "confusion_matrix": cm,
            "per_class_report": per_class,
        },
        "dataset_info": dataset_info,
        "file_path": str(model_out),
        "trained_at": trained_at,
    }
    metadata_out.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    return metadata


def main() -> None:
    parser = argparse.ArgumentParser(description="Train dynamic ISL LSTM/GRU classifier.")
    parser.add_argument("--data-dir", type=Path, default=Path("datasets/raw/dynamic"))
    parser.add_argument("--model-out", type=Path, default=Path("models/isl_dynamic_lstm.keras"))
    parser.add_argument("--metadata-out", type=Path, default=Path("models/isl_dynamic_metadata.json"))
    parser.add_argument("--sequence-length", type=int, default=30)
    parser.add_argument("--rnn-type", choices=["lstm", "gru"], default="lstm")
    parser.add_argument("--epochs", type=int, default=40)
    parser.add_argument("--batch-size", type=int, default=16)
    parser.add_argument("--test-size", type=float, default=0.2)
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    meta = train_dynamic_model(
        dataset_dir=args.data_dir,
        model_out=args.model_out,
        metadata_out=args.metadata_out,
        sequence_length=args.sequence_length,
        rnn_type=args.rnn_type,
        epochs=args.epochs,
        batch_size=args.batch_size,
        test_size=args.test_size,
        random_state=args.seed,
    )
    print(json.dumps(meta["metrics"], indent=2))


if __name__ == "__main__":
    main()
