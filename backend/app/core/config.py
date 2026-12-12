"""Application configuration loaded from environment variables and .env."""

from __future__ import annotations

import os
import secrets
from functools import lru_cache
from pathlib import Path


ROOT_DIR = Path(__file__).resolve().parents[3]
BACKEND_DIR = ROOT_DIR / "backend"


def _load_dotenv_file(env_path: Path) -> None:
    """Parse a .env file into os.environ without overwriting existing env vars."""
    if not env_path.is_file():
        return
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = value


_load_dotenv_file(ROOT_DIR / ".env")

# Ensure Keras writes cache inside the workspace when home directory is restricted.
os.environ.setdefault("KERAS_HOME", str(ROOT_DIR / ".keras_cache"))


def _resolve_path(raw: str, default: Path) -> Path:
    if not raw:
        return default
    p = Path(raw)
    return p if p.is_absolute() else (ROOT_DIR / p).resolve()


class Settings:
    """Runtime settings for SignBridge AI backend."""

    def __init__(self) -> None:
        self.app_name: str = os.getenv("APP_NAME", "SignBridge AI")
        self.app_env: str = os.getenv("APP_ENV", "development")
        self.debug: bool = os.getenv("DEBUG", "true").lower() in {"1", "true", "yes"}
        self.host: str = os.getenv("HOST", "0.0.0.0")
        self.port: int = int(os.getenv("PORT", "8000"))

        env_secret = os.getenv("SECRET_KEY", "").strip()
        if not env_secret or env_secret == "change-this-to-a-long-random-secret-key-for-production":
            # Ephemeral development secret; never hardcode a static production secret.
            env_secret = secrets.token_urlsafe(48)
            self.using_ephemeral_secret = True
        else:
            self.using_ephemeral_secret = False
        self.secret_key: str = env_secret

        self.access_token_expire_minutes: int = int(
            os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "10080")
        )
        self.cookie_name: str = "signbridge_session"
        self.guest_cookie_name: str = "signbridge_guest"
        self.cookie_secure: bool = os.getenv("COOKIE_SECURE", "false").lower() in {
            "1",
            "true",
            "yes",
        }
        self.cookie_samesite: str = os.getenv("COOKIE_SAMESITE", "lax")

        default_db = f"sqlite:///{(BACKEND_DIR / 'signbridge.db').as_posix()}"
        raw_db = os.getenv("DATABASE_URL", "").strip()
        if raw_db.startswith("sqlite:///./"):
            rel = raw_db.removeprefix("sqlite:///./")
            self.database_url = f"sqlite:///{(ROOT_DIR / rel).as_posix()}"
        else:
            self.database_url = raw_db or default_db

        raw_origins = os.getenv(
            "CORS_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173",
        )
        self.cors_origins: list[str] = [
            o.strip() for o in raw_origins.split(",") if o.strip()
        ]

        self.models_dir: Path = _resolve_path(
            os.getenv("MODELS_DIR", ""), ROOT_DIR / "models"
        )
        self.static_model_path: Path = _resolve_path(
            os.getenv("STATIC_MODEL_PATH", ""),
            self.models_dir / "isl_static_classifier.joblib",
        )
        self.static_metadata_path: Path = _resolve_path(
            os.getenv("STATIC_METADATA_PATH", ""),
            self.models_dir / "isl_static_metadata.json",
        )
        self.dynamic_model_path: Path = _resolve_path(
            os.getenv("DYNAMIC_MODEL_PATH", ""),
            self.models_dir / "isl_dynamic_lstm.keras",
        )
        self.dynamic_metadata_path: Path = _resolve_path(
            os.getenv("DYNAMIC_METADATA_PATH", ""),
            self.models_dir / "isl_dynamic_metadata.json",
        )
        self.hand_landmarker_task_path: Path = _resolve_path(
            os.getenv("HAND_LANDMARKER_TASK_PATH", ""),
            self.models_dir / "hand_landmarker.task",
        )

        self.enable_grammar_assist: bool = os.getenv(
            "ENABLE_GRAMMAR_ASSIST", "false"
        ).lower() in {"1", "true", "yes"}
        self.max_ws_message_bytes: int = int(
            os.getenv("MAX_WS_MESSAGE_BYTES", str(256 * 1024))
        )
        self.max_sequence_frames: int = int(os.getenv("MAX_SEQUENCE_FRAMES", "120"))


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached application settings instance."""
    return Settings()
