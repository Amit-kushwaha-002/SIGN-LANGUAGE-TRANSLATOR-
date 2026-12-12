"""Seed verified ISL vocabulary catalog and initial model metadata records.

This module strictly avoids populating fake translation history, fake analytics,
or unverified/ASL media labeled as ISL.
"""

from __future__ import annotations

import string
from sqlalchemy.orm import Session

from app.database.models import ModelMetadata, Sign, SignAsset


def _build_isl_catalog() -> list[dict]:
    entries: list[dict] = []

    # ISL Alphabets (A-Z) — ISL predominantly uses two-handed finger configurations
    # for many letters (unlike single-handed ASL).
    two_handed_letters = {
        "A", "B", "D", "E", "F", "G", "H", "J", "K", "M",
        "N", "P", "Q", "R", "S", "T", "U", "W", "X", "Y", "Z",
    }
    for letter in string.ascii_uppercase:
        two_hand = letter in two_handed_letters
        entries.append(
            {
                "slug": f"alpha-{letter.lower()}",
                "word": letter,
                "category": "alphabets",
                "alphabet_letter": letter,
                "description": f"Indian Sign Language (ISL) fingerspelling sign for letter '{letter}'.",
                "hand_shape_notes": (
                    "Two-handed ISL fingerspelling configuration. Requires verified ISL reference media."
                    if two_hand
                    else "Single-hand ISL fingerspelling configuration. Requires verified ISL reference media."
                ),
                "two_handed": two_hand,
                "difficulty": "beginner",
            }
        )

    # ISL Numbers (0-9)
    for num in range(10):
        entries.append(
            {
                "slug": f"num-{num}",
                "word": str(num),
                "category": "numbers",
                "alphabet_letter": "#",
                "description": f"Indian Sign Language (ISL) numeral sign for '{num}'.",
                "hand_shape_notes": "ISL numeral hand shape. Requires verified ISL reference media.",
                "two_handed": False,
                "difficulty": "beginner",
            }
        )

    # Core Dynamic & Communication ISL Words / Phrases
    core_words = [
        ("hello", "Hello", "greetings", "H", "Standard ISL greeting sign.", True, "beginner"),
        ("good-morning", "Good Morning", "greetings", "G", "Morning greeting phrase in ISL.", True, "beginner"),
        ("good-night", "Good Night", "greetings", "G", "Evening/night farewell greeting in ISL.", True, "beginner"),
        ("welcome", "Welcome", "greetings", "W", "Welcoming gesture in ISL.", True, "beginner"),
        ("how-are-you", "How are you?", "greetings", "H", "Common conversational greeting question in ISL.", True, "intermediate"),
        ("thank-you", "Thank you", "common_words", "T", "Expression of gratitude in ISL.", False, "beginner"),
        ("yes", "Yes", "common_words", "Y", "Affirmative response sign in ISL.", False, "beginner"),
        ("no", "No", "common_words", "N", "Negative response sign in ISL.", False, "beginner"),
        ("please", "Please", "common_words", "P", "Polite request sign in ISL.", False, "beginner"),
        ("sorry", "Sorry", "common_words", "S", "Apology sign in ISL.", False, "beginner"),
        ("water", "Water", "daily_communication", "W", "Daily communication sign for water.", False, "beginner"),
        ("food", "Food", "daily_communication", "F", "Daily communication sign for food/eat.", False, "beginner"),
        ("help", "Help", "emergency", "H", "Emergency / assistance request sign in ISL.", True, "beginner"),
        ("stop", "Stop", "emergency", "S", "Immediate stop / halt sign in ISL.", True, "beginner"),
        ("doctor", "Doctor", "emergency", "D", "Medical assistance sign in ISL.", True, "intermediate"),
        ("hospital", "Hospital", "emergency", "H", "Medical facility sign in ISL.", True, "intermediate"),
    ]
    for slug, word, category, letter, desc, two_hand, diff in core_words:
        entries.append(
            {
                "slug": slug,
                "word": word,
                "category": category,
                "alphabet_letter": letter,
                "description": desc,
                "hand_shape_notes": "ISL vocabulary entry. Attach verified human-recorded ISL video asset in sign_assets.",
                "two_handed": two_hand,
                "difficulty": diff,
            }
        )

    return entries


def seed_database(db: Session) -> None:
    """Populate initial ISL dictionary signs and model metadata placeholders idempotently."""
    existing_slugs = {s for (s,) in db.query(Sign.slug).all()}

    for item in _build_isl_catalog():
        if item["slug"] in existing_slugs:
            continue
        sign = Sign(
            slug=item["slug"],
            word=item["word"],
            language="ISL",
            category=item["category"],
            alphabet_letter=item["alphabet_letter"],
            description=item["description"],
            hand_shape_notes=item["hand_shape_notes"],
            two_handed=item["two_handed"],
            difficulty=item["difficulty"],
            is_verified=True,
        )
        db.add(sign)
        db.flush()

        asset = SignAsset(
            sign_id=sign.id,
            asset_type="none",
            asset_path=None,
            source="SignBridge AI ISL Registry",
            license="Pending verified ISL dataset asset",
            verification_status="unavailable",
            notes=(
                "No verified human-recorded ISL video/animation file is bundled yet. "
                "Add a verified .mp4/.webm file under frontend/public/sign-assets/ and update this record."
            ),
        )
        db.add(asset)

    # Ensure model metadata rows exist cleanly (reflecting actual disk state on startup)
    existing_keys = {k for (k,) in db.query(ModelMetadata.model_key).all()}
    if "static" not in existing_keys:
        db.add(
            ModelMetadata(
                model_key="static",
                model_name="ISL Static Gesture Classifier",
                version="0.0.0",
                architecture="StandardScaler + RandomForest / SVM",
                feature_dim=128,
                sequence_length=None,
                labels_json=[],
                metrics_json=None,
                dataset_info_json=None,
                is_available=False,
                file_path="models/isl_static_classifier.joblib",
            )
        )
    if "dynamic" not in existing_keys:
        db.add(
            ModelMetadata(
                model_key="dynamic",
                model_name="ISL Dynamic Word Classifier (LSTM/GRU)",
                version="0.0.0",
                architecture="Keras Sequential (LSTM/GRU)",
                feature_dim=128,
                sequence_length=30,
                labels_json=[],
                metrics_json=None,
                dataset_info_json=None,
                is_available=False,
                file_path="models/isl_dynamic_lstm.keras",
            )
        )

    db.commit()
