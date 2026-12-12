"""Train static ISL hand gesture classifier (Random Forest or SVM) on extracted landmarks."""

from __future__ import annotations

import argparse
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import joblib
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)
from sklearn.model_selection import GroupShuffleSplit, StratifiedShuffleSplit
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVC

from ai.preprocessing.landmarks import FRAME_FEATURE_DIM, count_detected_hands, extract_frame_features


def load_static_records(
    dataset_dir: Path,
) -> tuple[np.ndarray, np.ndarray, np.ndarray, dict[str, Any]]:
    """Load and validate static landmark records from JSONL files."""
    features: list[np.ndarray] = []
    labels: list[str] = []
    groups: list[str] = []
    rejected = 0

    for fp in sorted(dataset_dir.rglob("*.jsonl")):
        with fp.open("r", encoding="utf-8") as fh:
            for raw in fh:
                line = raw.strip()
                if not line:
                    continue
                try:
                    rec = json.loads(line)
                    label = str(rec["label"]).strip()
                    if not label:
                        rejected += 1
                        continue
                    vec = extract_frame_features(rec.get("hands", []))
                    if count_detected_hands(vec) == 0:
                        rejected += 1
                        continue
                    signer = str(rec.get("signer_id", "default"))
                    session = str(rec.get("session_id", "default"))
                    features.append(vec)
                    labels.append(label)
                    groups.append(f"{signer}:{session}")
                except Exception:
                    rejected += 1

    if not features:
        raise ValueError(f"No valid static samples found in {dataset_dir}")

    x = np.stack(features, axis=0)
    y = np.asarray(labels)
    g = np.asarray(groups)
    info = {
        "valid_samples": int(len(y)),
        "rejected_samples": int(rejected),
        "unique_groups": int(len(np.unique(g))),
        "classes": sorted(np.unique(y).tolist()),
    }
    return x, y, g, info


def split_train_test(
    x: np.ndarray,
    y: np.ndarray,
    groups: np.ndarray,
    test_size: float = 0.2,
    random_state: int = 42,
) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray, str]:
    """Prefer signer/session group split to avoid leakage; fall back to stratified split."""
    unique_groups = np.unique(groups)
    if len(unique_groups) >= 2:
        splitter = GroupShuffleSplit(n_splits=1, test_size=test_size, random_state=random_state)
        train_idx, test_idx = next(splitter.split(x, y, groups))
        train_classes = set(y[train_idx].tolist())
        test_classes = set(y[test_idx].tolist())
        if train_classes == set(y.tolist()) and len(test_classes) >= 1:
            return x[train_idx], x[test_idx], y[train_idx], y[test_idx], "group_signer_session"

    splitter_strat = StratifiedShuffleSplit(
        n_splits=1, test_size=test_size, random_state=random_state
    )
    train_idx, test_idx = next(splitter_strat.split(x, y))
    return x[train_idx], x[test_idx], y[train_idx], y[test_idx], "stratified_sample"


def train_static_model(
    dataset_dir: Path,
    model_out: Path,
    metadata_out: Path,
    model_type: str = "rf",
    test_size: float = 0.2,
    random_state: int = 42,
) -> dict[str, Any]:
    """Train, evaluate on held-out split, and export static ISL model + metadata."""
    x, y, groups, dataset_info = load_static_records(dataset_dir)
    classes = sorted(np.unique(y).tolist())
    if len(classes) < 2:
        raise ValueError("Static training requires at least 2 distinct sign classes.")

    x_train, x_test, y_train, y_test, split_strategy = split_train_test(
        x, y, groups, test_size=test_size, random_state=random_state
    )

    if model_type == "svm":
        clf: Pipeline = Pipeline(
            [
                ("scaler", StandardScaler()),
                ("clf", SVC(kernel="rbf", C=10.0, gamma="scale", probability=True, random_state=random_state)),
            ]
        )
        arch_name = "StandardScaler + RBF SVM"
    else:
        clf = Pipeline(
            [
                ("scaler", StandardScaler()),
                (
                    "clf",
                    RandomForestClassifier(
                        n_estimators=300,
                        max_depth=None,
                        min_samples_split=2,
                        class_weight="balanced",
                        n_jobs=-1,
                        random_state=random_state,
                    ),
                ),
            ]
        )
        arch_name = "StandardScaler + RandomForestClassifier"

    clf.fit(x_train, y_train)
    y_pred = clf.predict(x_test)

    acc = float(accuracy_score(y_test, y_pred))
    precision_w = float(precision_score(y_test, y_pred, average="weighted", zero_division=0))
    recall_w = float(recall_score(y_test, y_pred, average="weighted", zero_division=0))
    f1_w = float(f1_score(y_test, y_pred, average="weighted", zero_division=0))
    cm = confusion_matrix(y_test, y_pred, labels=classes).tolist()
    per_class = classification_report(
        y_test, y_pred, labels=classes, output_dict=True, zero_division=0
    )

    model_out.parent.mkdir(parents=True, exist_ok=True)
    metadata_out.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(clf, model_out)

    trained_at = datetime.now(timezone.utc).isoformat()
    metadata: dict[str, Any] = {
        "model_key": "static",
        "model_name": "ISL Static Gesture Classifier",
        "version": "1.0.0",
        "architecture": arch_name,
        "feature_dim": FRAME_FEATURE_DIM,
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
    parser = argparse.ArgumentParser(description="Train static ISL gesture classifier.")
    parser.add_argument("--data-dir", type=Path, default=Path("datasets/raw/static"))
    parser.add_argument("--model-out", type=Path, default=Path("models/isl_static_classifier.joblib"))
    parser.add_argument("--metadata-out", type=Path, default=Path("models/isl_static_metadata.json"))
    parser.add_argument("--model-type", choices=["rf", "svm"], default="rf")
    parser.add_argument("--test-size", type=float, default=0.2)
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    meta = train_static_model(
        dataset_dir=args.data_dir,
        model_out=args.model_out,
        metadata_out=args.metadata_out,
        model_type=args.model_type,
        test_size=args.test_size,
        random_state=args.seed,
    )
    print(json.dumps(meta["metrics"], indent=2))


if __name__ == "__main__":
    main()
