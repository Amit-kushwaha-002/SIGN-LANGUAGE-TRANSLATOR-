"""Evaluate saved static or dynamic ISL models on a held-out dataset split."""

from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
from typing import Any

import joblib
import numpy as np
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix, f1_score

from ai.training.train_dynamic import load_dynamic_records
from ai.training.train_static import load_static_records, split_train_test


def evaluate_static(model_path: Path, data_dir: Path, test_size: float = 0.2) -> dict[str, Any]:
    clf = joblib.load(model_path)
    x, y, groups, _ = load_static_records(data_dir)
    _, x_test, _, y_test, split_strategy = split_train_test(x, y, groups, test_size=test_size)
    y_pred = clf.predict(x_test)
    labels = sorted(np.unique(y_test).tolist())
    return {
        "model_path": str(model_path),
        "split_strategy": split_strategy,
        "test_samples": int(len(y_test)),
        "accuracy": round(float(accuracy_score(y_test, y_pred)), 4),
        "f1_weighted": round(float(f1_score(y_test, y_pred, average="weighted", zero_division=0)), 4),
        "confusion_matrix": confusion_matrix(y_test, y_pred, labels=labels).tolist(),
        "report": classification_report(y_test, y_pred, labels=labels, output_dict=True, zero_division=0),
    }


def evaluate_dynamic(
    model_path: Path, metadata_path: Path, data_dir: Path, test_size: float = 0.2
) -> dict[str, Any]:
    os.environ.setdefault("KERAS_HOME", str(Path.cwd() / ".keras_cache"))
    import tensorflow as tf

    meta = json.loads(metadata_path.read_text(encoding="utf-8"))
    seq_len = int(meta.get("sequence_length", 30))
    classes: list[str] = list(meta["labels"])
    model = tf.keras.models.load_model(model_path)

    x, y_str, groups, _ = load_dynamic_records(data_dir, sequence_length=seq_len)
    _, x_test, _, y_test, split_strategy = split_train_test(x, y_str, groups, test_size=test_size)
    probs = model.predict(x_test, verbose=0)
    y_pred = [classes[int(idx)] for idx in np.argmax(probs, axis=1)]
    return {
        "model_path": str(model_path),
        "split_strategy": split_strategy,
        "test_samples": int(len(y_test)),
        "accuracy": round(float(accuracy_score(y_test, y_pred)), 4),
        "f1_weighted": round(float(f1_score(y_test, y_pred, average="weighted", zero_division=0)), 4),
        "confusion_matrix": confusion_matrix(y_test, y_pred, labels=classes).tolist(),
        "report": classification_report(y_test, y_pred, labels=classes, output_dict=True, zero_division=0),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Evaluate trained SignBridge AI models.")
    parser.add_argument("--type", choices=["static", "dynamic"], required=True)
    parser.add_argument("--model-path", type=Path, required=True)
    parser.add_argument("--metadata-path", type=Path, default=Path("models/isl_dynamic_metadata.json"))
    parser.add_argument("--data-dir", type=Path, required=True)
    parser.add_argument("--test-size", type=float, default=0.2)
    args = parser.parse_args()

    if args.type == "static":
        result = evaluate_static(args.model_path, args.data_dir, test_size=args.test_size)
    else:
        result = evaluate_dynamic(
            args.model_path, args.metadata_path, args.data_dir, test_size=args.test_size
        )
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
