"""CLI tool for collecting dynamic ISL temporal gesture sequences via MediaPipe Tasks API."""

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


def collect_dynamic_sequences(
    label: str,
    num_sequences: int,
    sequence_length: int,
    signer_id: str,
    session_id: str,
    output_dir: Path,
    model_asset_path: Path,
    camera_index: int = 0,
    lighting: str = "standard",
    background: str = "plain",
) -> Path:
    """Capture N fixed-length temporal gesture sequences using developer webcam."""
    if not model_asset_path.is_file():
        raise FileNotFoundError(f"Missing MediaPipe hand_landmarker.task at {model_asset_path}")

    options = vision.HandLandmarkerOptions(
        base_options=mp_python.BaseOptions(model_asset_path=str(model_asset_path)),
        running_mode=vision.RunningMode.VIDEO,
        num_hands=2,
        min_hand_detection_confidence=0.5,
        min_tracking_confidence=0.5,
    )

    target_dir = output_dir / signer_id / session_id / label.lower().replace(" ", "_")
    target_dir.mkdir(parents=True, exist_ok=True)
    cap = cv2.VideoCapture(camera_index)
    if not cap.isOpened():
        raise RuntimeError(f"Could not open webcam index {camera_index}")

    start_ts = time.monotonic()
    saved = 0
    try:
        with vision.HandLandmarker.create_from_options(options) as landmarker:
            print("Press SPACE to record one sequence, Q to quit.")
            while saved < num_sequences:
                ok, frame = cap.read()
                if not ok:
                    continue
                cv2.putText(
                    frame,
                    f"Dynamic '{label}' | Saved {saved}/{num_sequences} | Press SPACE",
                    (16, 36),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.7,
                    (37, 99, 235),
                    2,
                )
                cv2.imshow("SignBridge AI - Dynamic Collector", frame)
                key = cv2.waitKey(1) & 0xFF
                if key in (ord("q"), 27):
                    break
                if key != ord(" "):
                    continue

                frames_data: list[list[dict]] = []
                detected_frames = 0
                for frame_idx in range(sequence_length):
                    ok_rec, rec_frame = cap.read()
                    if not ok_rec:
                        continue
                    rgb = cv2.cvtColor(rec_frame, cv2.COLOR_BGR2RGB)
                    mp_img = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
                    ts_ms = int((time.monotonic() - start_ts) * 1000)
                    result = landmarker.detect_for_video(mp_img, ts_ms)
                    hands_payload = _extract_hands_from_result(result)
                    if hands_payload:
                        detected_frames += 1
                    frames_data.append(hands_payload)
                    cv2.putText(
                        rec_frame,
                        f"REC {label}: frame {frame_idx + 1}/{sequence_length}",
                        (16, 36),
                        cv2.FONT_HERSHEY_SIMPLEX,
                        0.75,
                        (22, 163, 74),
                        2,
                    )
                    cv2.imshow("SignBridge AI - Dynamic Collector", rec_frame)
                    cv2.waitKey(1)

                if detected_frames < max(5, sequence_length // 4):
                    print(f"Rejected sequence ({detected_frames} hand frames detected).")
                    continue

                sample_id = f"seq_{int(time.time() * 1000)}_{saved:03d}"
                out_file = target_dir / f"{sample_id}.json"
                payload = {
                    "label": label,
                    "signer_id": signer_id,
                    "session_id": session_id,
                    "lighting": lighting,
                    "background": background,
                    "sequence_length": len(frames_data),
                    "collected_at": datetime.now(timezone.utc).isoformat(),
                    "frames": frames_data,
                }
                out_file.write_text(json.dumps(payload), encoding="utf-8")
                saved += 1
                print(f"Saved {out_file}")
    finally:
        cap.release()
        cv2.destroyAllWindows()

    return target_dir


def main() -> None:
    parser = argparse.ArgumentParser(description="Collect dynamic ISL gesture sequences.")
    parser.add_argument("--label", required=True, help="Target ISL word (e.g. Hello, Thank you)")
    parser.add_argument("--sequences", type=int, default=30)
    parser.add_argument("--sequence-length", type=int, default=30)
    parser.add_argument("--signer-id", default="signer_01")
    parser.add_argument("--session-id", default="session_01")
    parser.add_argument("--output-dir", type=Path, default=Path("datasets/raw/dynamic"))
    parser.add_argument("--task-model", type=Path, default=Path("models/hand_landmarker.task"))
    parser.add_argument("--camera", type=int, default=0)
    parser.add_argument("--lighting", default="standard")
    parser.add_argument("--background", default="plain")
    args = parser.parse_args()

    collect_dynamic_sequences(
        label=args.label,
        num_sequences=args.sequences,
        sequence_length=args.sequence_length,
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
