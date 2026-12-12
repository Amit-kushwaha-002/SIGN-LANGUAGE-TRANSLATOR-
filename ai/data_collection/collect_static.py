"""CLI tool for collecting static ISL hand landmark datasets via MediaPipe Tasks API."""

from __future__ import annotations

import argparse
import json
import os
import time
from datetime import datetime, timezone
from pathlib import Path

os.environ.setdefault("KERAS_HOME", str(Path.cwd() / ".keras_cache"))

import cv2
import mediapipe as mp
from mediapipe.tasks import python as mp_python
from mediapipe.tasks.python import vision

from ai.preprocessing.landmarks import count_detected_hands, extract_frame_features


def _extract_hands_from_result(result: vision.HandLandmarkerResult) -> list[dict]:
    hands_payload: list[dict] = []
    if not result.hand_landmarks:
        return hands_payload
    for idx, landmarks in enumerate(result.hand_landmarks):
        handedness = "Right"
        if result.handedness and idx < len(result.handedness) and result.handedness[idx]:
            handedness = result.handedness[idx][0].category_name
        hands_payload.append(
            {
                "handedness": handedness,
                "landmarks": [{"x": lm.x, "y": lm.y, "z": lm.z} for lm in landmarks],
            }
        )
    return hands_payload


def collect_from_images(
    image_dir: Path,
    label: str,
    signer_id: str,
    session_id: str,
    output_dir: Path,
    model_asset_path: Path,
    lighting: str = "standard",
    background: str = "plain",
) -> Path:
    """Extract landmarks from a folder of static sign images into JSONL."""
    if not model_asset_path.is_file():
        raise FileNotFoundError(
            f"Missing MediaPipe hand_landmarker.task at {model_asset_path}"
        )

    options = vision.HandLandmarkerOptions(
        base_options=mp_python.BaseOptions(model_asset_path=str(model_asset_path)),
        running_mode=vision.RunningMode.IMAGE,
        num_hands=2,
        min_hand_detection_confidence=0.5,
    )

    out_path = output_dir / signer_id / session_id / f"{label}.jsonl"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    accepted = 0
    rejected = 0

    with vision.HandLandmarker.create_from_options(options) as landmarker:
        with out_path.open("a", encoding="utf-8") as fh:
            for img_path in sorted(image_dir.iterdir()):
                if img_path.suffix.lower() not in {".jpg", ".jpeg", ".png", ".bmp", ".webp"}:
                    continue
                bgr = cv2.imread(str(img_path))
                if bgr is None:
                    rejected += 1
                    continue
                rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
                mp_img = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
                result = landmarker.detect(mp_img)
                hands_payload = _extract_hands_from_result(result)
                try:
                    vec = extract_frame_features(hands_payload)
                    if count_detected_hands(vec) == 0:
                        rejected += 1
                        continue
                except ValueError:
                    rejected += 1
                    continue

                record = {
                    "label": label,
                    "signer_id": signer_id,
                    "session_id": session_id,
                    "lighting": lighting,
                    "background": background,
                    "source_file": img_path.name,
                    "collected_at": datetime.now(timezone.utc).isoformat(),
                    "hands": hands_payload,
                }
                fh.write(json.dumps(record) + "\n")
                accepted += 1

    print(f"Image extraction complete: accepted={accepted}, rejected={rejected}, output={out_path}")
    return out_path


def collect_from_webcam(
    label: str,
    num_samples: int,
    signer_id: str,
    session_id: str,
    output_dir: Path,
    model_asset_path: Path,
    camera_index: int = 0,
    lighting: str = "standard",
    background: str = "plain",
) -> Path:
    """Interactively capture static hand landmarks from a local developer webcam."""
    if not model_asset_path.is_file():
        raise FileNotFoundError(
            f"Missing MediaPipe hand_landmarker.task at {model_asset_path}"
        )

    options = vision.HandLandmarkerOptions(
        base_options=mp_python.BaseOptions(model_asset_path=str(model_asset_path)),
        running_mode=vision.RunningMode.VIDEO,
        num_hands=2,
        min_hand_detection_confidence=0.5,
        min_tracking_confidence=0.5,
    )

    out_path = output_dir / signer_id / session_id / f"{label}.jsonl"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    cap = cv2.VideoCapture(camera_index)
    if not cap.isOpened():
        raise RuntimeError(f"Could not open webcam index {camera_index}")

    collected = 0
    recording = False
    start_ts = time.monotonic()

    try:
        with vision.HandLandmarker.create_from_options(options) as landmarker:
            with out_path.open("a", encoding="utf-8") as fh:
                print("Press SPACE to start/pause recording, Q to quit.")
                while collected < num_samples:
                    ok, frame = cap.read()
                    if not ok:
                        continue
                    rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
                    mp_img = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
                    ts_ms = int((time.monotonic() - start_ts) * 1000)
                    result = landmarker.detect_for_video(mp_img, ts_ms)
                    hands_payload = _extract_hands_from_result(result)

                    status = f"Label: {label} | {collected}/{num_samples} | {'REC' if recording else 'PAUSED'}"
                    cv2.putText(frame, status, (16, 36), cv2.FONT_HERSHEY_SIMPLEX, 0.75, (37, 99, 235), 2)
                    cv2.imshow("SignBridge AI - Static Collector", frame)

                    if recording and hands_payload:
                        vec = extract_frame_features(hands_payload)
                        if count_detected_hands(vec) > 0:
                            record = {
                                "label": label,
                                "signer_id": signer_id,
                                "session_id": session_id,
                                "lighting": lighting,
                                "background": background,
                                "collected_at": datetime.now(timezone.utc).isoformat(),
                                "hands": hands_payload,
                            }
                            fh.write(json.dumps(record) + "\n")
                            collected += 1

                    key = cv2.waitKey(1) & 0xFF
                    if key == ord(" "):
                        recording = not recording
                    elif key in (ord("q"), 27):
                        break
    finally:
        cap.release()
        cv2.destroyAllWindows()

    print(f"Webcam collection finished: collected={collected}, output={out_path}")
    return out_path


def main() -> None:
    parser = argparse.ArgumentParser(description="Collect static ISL hand landmarks.")
    parser.add_argument("--label", required=True, help="Target ISL sign label (e.g. A, B, 5)")
    parser.add_argument("--signer-id", default="signer_01")
    parser.add_argument("--session-id", default="session_01")
    parser.add_argument("--output-dir", type=Path, default=Path("datasets/raw/static"))
    parser.add_argument("--task-model", type=Path, default=Path("models/hand_landmarker.task"))
    parser.add_argument("--lighting", default="standard")
    parser.add_argument("--background", default="plain")
    parser.add_argument("--image-dir", type=Path, default=None, help="Optional folder of static images")
    parser.add_argument("--samples", type=int, default=100)
    parser.add_argument("--camera", type=int, default=0)
    args = parser.parse_args()

    if args.image_dir is not None:
        collect_from_images(
            image_dir=args.image_dir,
            label=args.label,
            signer_id=args.signer_id,
            session_id=args.session_id,
            output_dir=args.output_dir,
            model_asset_path=args.task_model,
            lighting=args.lighting,
            background=args.background,
        )
    else:
        collect_from_webcam(
            label=args.label,
            num_samples=args.samples,
            signer_id=args.signer_id,
            session_id=args.session_id,
            output_dir=args.output_dir,
            model_asset_path=args.task_model,
            camera_index=args.camera,
            lighting=args.lighting,
            background=args.background,
        )


if __name__ == "__main__":
    main()
