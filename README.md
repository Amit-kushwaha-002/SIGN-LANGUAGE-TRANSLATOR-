# SignBridge AI — Real-Time Indian Sign Language Translator

**Breaking Barriers, Connecting People.**

SignBridge AI is a full-stack, accessibility-first web application for two-way communication between Indian Sign Language (ISL) users and non-signers. It combines browser-side MediaPipe Hand Landmarker tracking, a modular FastAPI backend, Scikit-learn static gesture classification, TensorFlow/Keras LSTM/GRU temporal gesture recognition, Web Speech synthesis/recognition, and a structured ISL dictionary and learning module.

---

## Table of Contents

1. [Problem Statement & Proposed Solution](#problem-statement--proposed-solution)
2. [Features](#features)
3. [Technology Stack](#technology-stack)
4. [System Architecture & Diagrams](#system-architecture--diagrams)
5. [Project Folder Structure](#project-folder-structure)
6. [Prerequisites & Installation (Windows PowerShell)](#prerequisites--installation-windows-powershell)
7. [Dataset Collection, Model Training & Evaluation](#dataset-collection-model-training--evaluation)
8. [API Documentation](#api-documentation)
9. [Privacy Considerations & Known Limitations](#privacy-considerations--known-limitations)
10. [Deployment Instructions](#deployment-instructions)
11. [Troubleshooting & Future Enhancements](#troubleshooting--future-enhancements)

---

## Problem Statement & Proposed Solution

### Problem Statement
Deaf and hard-of-hearing individuals who use Indian Sign Language (ISL) face daily communication barriers in clinics, classrooms, workplaces, and public services where non-signers do not understand ISL. Furthermore, many student prototypes conflate American Sign Language (ASL) with ISL, use server-side `cv2.VideoCapture` that fails for remote browser users, or fabricate fake predictions when no trained model exists.

### Proposed Solution
SignBridge AI solves this with an honest, production-oriented engineering architecture:
- **Browser-side Hand Tracking**: Uses Browser `MediaDevices.getUserMedia` + `@mediapipe/tasks-vision` `HandLandmarker` (with local WASM & `.task` assets) to extract 21 3D landmarks per hand (up to 2 hands) plus Left/Right handedness.
- **ISL-Specific Pipelines**: Separates static ISL fingerspelling/numeral recognition (`RandomForest` / `SVM` on 128-dim handedness-aware normalized features) from dynamic isolated-word recognition (`LSTM` / `GRU` over 30–60 frame sequences).
- **Honest Availability Reporting**: When no trained ISL model or verified video asset is present, the app explicitly reports real availability status instead of faking predictions or substituting ASL media.
- **Two-Way Accessibility**: Includes Sign-to-Text/Speech, Text-to-Sign, Voice-to-Sign (`en-IN` and `hi-IN`), ISL Learning & Quizzes, Searchable Dictionary, Translation History, and WCAG 2.2 AA accessibility controls.

---

## Features

- **Live Sign-to-Text & Speech (`/translator`)**:
  - Real-time webcam preview with 21-landmark two-hand skeleton overlay, camera selector, mirror toggle, fullscreen mode, and live FPS counter.
  - WebSocket streaming (`/ws/recognition`) with temporal smoothing, confidence threshold, repeated-prediction cooldown, and unknown-gesture handling.
  - Deterministic sentence assembly preserving raw recognized sign sequence alongside editable output text.
  - Browser Web Speech synthesis (Play, Pause, Resume, Stop, voice/rate/volume controls) and `.txt` transcript export.
- **Text-to-Sign (`/text-to-sign`) & Voice-to-Sign (`/voice-to-sign`)**:
  - Word-by-word lookup against the verified `signs` / `sign_assets` SQLite registry with playback speed, replay, and explicit unavailability states for missing human-recorded ISL videos.
  - Web Speech Recognition (`en-IN` / `hi-IN`) with remote processing notice and manual text fallback.
- **Learn ISL (`/learn`) & Sign Dictionary (`/dictionary`)**:
  - Categories: Alphabets, Numbers, Greetings, Common Words, Daily Communication, Emergency Signs.
  - Alphabetical index (`#`, `A`–`Z`), category filters, bookmarks, practice logging, and persisted knowledge quizzes.
- **Translation History (`/history`) & Dashboard (`/dashboard`)**:
  - Isolated per-user or per-guest SQLite storage, search, mode/date filters, CSV & TXT export, and real Recharts statistics computed solely from stored records.
- **Authentication & Settings (`/login`, `/register`, `/settings`)**:
  - Argon2id password hashing, JWT in HTTP-only cookies, full Guest Mode, Light/Dark/System themes, font scaling, high contrast, and reduced motion.

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, React Router, Lucide React, Recharts, Framer Motion, `@mediapipe/tasks-vision`, Web Speech API |
| Backend | Python 3.10+, FastAPI, Uvicorn, Pydantic v2, SQLAlchemy 2.0, SQLite, WebSockets, Argon2id, PyJWT |
| AI / ML | MediaPipe Tasks API (`HandLandmarker`), OpenCV, NumPy, Pandas, Scikit-learn, TensorFlow / Keras (LSTM & GRU), Joblib |

---

## System Architecture & Diagrams

### 1. System Architecture

```mermaid
flowchart TD
    User["User Browser (Webcam & Microphone)"] --> FE["React + TypeScript + Vite Frontend"]
    FE --> MP["MediaPipe HandLandmarker WASM"]
    MP -->|"21x3 Landmarks (1-2 Hands)"| WS["WebSocket /ws/recognition"]
    FE -->|"REST JSON + HTTP-only Cookie"| API["FastAPI Backend"]
    WS --> MM["ModelManager & PredictionSmoother"]
    API --> MM
    API --> SVC["Auth, Sign, History & Stats Services"]
    MM -->|"Static .joblib"| SK["Scikit-learn RF/SVM"]
    MM -->|"Dynamic .keras"| TF["TensorFlow LSTM/GRU"]
    SVC --> DB[("SQLite Database")]
```

### 2. Data Flow

```mermaid
flowchart LR
    Cam["Webcam Frame"] -->|"Browser MediaDevices"| Hand["MediaPipe HandLandmarker"]
    Hand -->|"21 Landmarks + Handedness"| Norm["128-Dim Normalization"]
    Norm -->|"Static Frame / Dynamic Sequence"| Pred["Classifier Inference"]
    Pred -->|"Threshold + Smoothing + Cooldown"| Sent["Deterministic Sentence Builder"]
    Sent -->|"Text Output"| TTS["Web Speech Synthesis"]
    Sent -->|"Save Action"| Hist[("SQLite translations")]
```

### 3. Use Case Diagram

```mermaid
flowchart LR
    Signer["ISL Signer"] --> UC1["Translate Signs to Text & Speech"]
    NonSigner["Non-Signer"] --> UC2["Translate Text or Voice to Signs"]
    Learner["ISL Learner"] --> UC3["Browse Dictionary & Take Quizzes"]
    All["Authenticated or Guest User"] --> UC4["Manage History & Accessibility Settings"]
    Dev["ML Engineer"] --> UC5["Collect Landmarks & Train ISL Models"]
```

### 4. Database ER Diagram

```mermaid
erDiagram
    users ||--o| user_settings : has
    users ||--o{ translations : owns
    users ||--o{ favorites : saves
    users ||--o{ learning_progress : tracks
    users ||--o{ quiz_results : submits
    signs ||--o{ sign_assets : references
    signs ||--o{ favorites : bookmarked_in
    signs ||--o{ learning_progress : measured_in

    users {
        int id PK
        string email
        string username
        string password_hash
        datetime created_at
    }
    translations {
        int id PK
        int user_id FK
        string guest_session_id
        string mode
        text input_text
        text output_text
        float confidence
        datetime created_at
    }
    signs {
        int id PK
        string slug
        string word
        string category
        bool two_handed
    }
    sign_assets {
        int id PK
        int sign_id FK
        string asset_type
        string asset_path
        string verification_status
    }
```

### 5. AI/ML Workflow

```mermaid
flowchart TD
    Collect["ai/data_collection (collect_static.py / collect_dynamic.py)"] --> Validate["ai/preprocessing/validate_dataset.py"]
    Validate --> Split["Signer/Session Group Split"]
    Split --> StaticTrain["train_static.py (RF / SVM)"]
    Split --> DynTrain["train_dynamic.py (LSTM / GRU)"]
    StaticTrain --> Eval["evaluate_models.py (Accuracy, P/R/F1, CM)"]
    DynTrain --> Eval
    Eval --> Export["models/*.joblib, *.keras, *_metadata.json"]
```

### 6. Translation Sequence Flow

```mermaid
sequenceDiagram
    participant B as Browser Camera & MediaPipe
    participant W as FastAPI WebSocket
    participant M as ModelManager
    participant S as SentenceBuilder

    B->>W: Connect /ws/recognition
    W-->>B: status (static/dynamic availability)
    loop Every throttled frame
        B->>W: static hands landmarks
        W->>M: extract_frame_features (128-dim) + predict
        M-->>W: smoothed prediction or unavailable notice
        W-->>B: prediction payload
    end
    B->>S: POST /api/sentence/build (append / space / punctuate)
    S-->>B: raw_sequence + constructed_text
```

---

## Project Folder Structure

```text
SIGN  LANGUASE TRANSLATOR/
├── ai/
│   ├── data_collection/     # collect_static.py, collect_dynamic.py
│   ├── preprocessing/       # landmarks.py, sequence.py, validate_dataset.py
│   ├── training/            # train_static.py, train_dynamic.py
│   ├── evaluation/          # evaluate_models.py
│   └── inference/           # predictor.py (PredictionSmoother)
├── backend/
│   ├── app/
│   │   ├── api/             # FastAPI routers & WebSocket handler
│   │   ├── core/            # config, security, logging
│   │   ├── database/        # SQLAlchemy models, session, seed
│   │   ├── ml/              # model_manager, sentence_builder
│   │   ├── schemas/         # Pydantic v2 request/response models
│   │   └── services/        # auth, signs, translations, statistics
│   ├── tests/               # pytest API & AI pipeline tests
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── public/              # icons, models/hand_landmarker.task, mediapipe/wasm, sign-assets
│   ├── src/
│   │   ├── components/      # Logo, StatusBadge, SignAssetPlayer
│   │   ├── context/         # AuthContext, ThemeSettingsContext
│   │   ├── hooks/           # useHandLandmarker, useRecognitionSocket, Web Speech hooks
│   │   ├── layouts/         # AppLayout (responsive collapsible sidebar)
│   │   ├── pages/           # All 12 application routes
│   │   ├── services/        # Typed API client
│   │   └── types/           # TypeScript interfaces
│   ├── package.json
│   └── vercel.json
├── datasets/                # raw/ and processed/ dataset directories
├── models/                  # hand_landmarker.task and trained ISL models
├── scripts/                 # setup.ps1, start-dev.ps1, stop-dev.ps1
├── .env.example
├── docker-compose.yml
└── README.md
```

---

## Prerequisites & Installation (Windows PowerShell)

- **Python**: 3.10 or 3.11
- **Node.js**: 18+ (tested with Node 25.6.1 / npm 11.9.0)

### Automated Setup

```powershell
.\scripts\setup.ps1
```

### Start Local Development Servers

```powershell
.\scripts\start-dev.ps1
```

Expected local URLs:
- **Frontend**: `http://localhost:5173`
- **Backend**: `http://localhost:8000`
- **API Docs (Swagger UI)**: `http://localhost:8000/docs`

### Stop Local Servers

```powershell
.\scripts\stop-dev.ps1
```

### Manual Backend & Frontend Commands

```powershell
# Backend
$env:KERAS_HOME = "$PWD\.keras_cache"
.\backend\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --host 0.0.0.0 --port 8000

# Frontend (in another terminal)
cd frontend
npm run dev
```

---

## Dataset Collection, Model Training & Evaluation

SignBridge AI does **not** ship synthetic or ASL-substituted weights as ISL models. Collect consenting Indian Sign Language samples and train models locally:

### 1. Collect Static Landmarks (Alphabets A–Z, Numbers 0–9)

```powershell
# From webcam
.\backend\.venv\Scripts\python.exe ai/data_collection/collect_static.py --label A --signer-id signer_01 --session-id session_01 --samples 150

# Or from an existing folder of labeled ISL images
.\backend\.venv\Scripts\python.exe ai/data_collection/collect_static.py --label A --image-dir path/to/isl_A_images --signer-id signer_01 --session-id session_01
```

### 2. Collect Dynamic Sequences (30–60 Frames for Isolated Words)

```powershell
.\backend\.venv\Scripts\python.exe ai/data_collection/collect_dynamic.py --label Hello --sequences 30 --sequence-length 30 --signer-id signer_01 --session-id session_01
```

### 3. Validate Datasets

```powershell
.\backend\.venv\Scripts\python.exe -m ai.preprocessing.validate_dataset --type static --data-dir datasets/raw/static
.\backend\.venv\Scripts\python.exe -m ai.preprocessing.validate_dataset --type dynamic --data-dir datasets/raw/dynamic --sequence-length 30
```

### 4. Train & Evaluate Models

```powershell
# Static classifier (rf or svm)
.\backend\.venv\Scripts\python.exe -m ai.training.train_static --data-dir datasets/raw/static --model-type rf

# Dynamic temporal classifier (lstm or gru)
.\backend\.venv\Scripts\python.exe -m ai.training.train_dynamic --data-dir datasets/raw/dynamic --rnn-type lstm --sequence-length 30 --epochs 40

# Standalone evaluation on held-out split
.\backend\.venv\Scripts\python.exe -m ai.evaluation.evaluate_models --type static --model-path models/isl_static_classifier.joblib --data-dir datasets/raw/static
```

Restart the backend after training so `ModelManager` loads the newly exported `.joblib` / `.keras` files and metadata JSON into `/api/models/status`.

---

## API Documentation

Interactive OpenAPI documentation is served at `http://localhost:8000/docs`.

Key endpoints:
- `GET /api/health` — Service, SQLite, and model readiness status.
- `GET /api/models/status`, `GET /api/models/labels` — Trained model availability, evaluation metrics, and supported labels.
- `POST /api/predict/static`, `POST /api/predict/dynamic` — Landmark inference endpoints.
- `POST /api/sentence/build` — Deterministic sign token assembly.
- `POST /api/translate/text` — Word-by-word text/voice-to-ISL-asset lookup.
- `GET /api/signs`, `GET /api/signs/{id}`, `POST /api/signs/{id}/favorite` — ISL dictionary and bookmarks.
- `POST /api/learning/practice`, `POST /api/learning/quiz`, `GET /api/learning/quiz` — Learning progress and quiz persistence.
- `GET /api/history`, `POST /api/history`, `DELETE /api/history/{id}`, `DELETE /api/history`, `GET /api/statistics` — History and real aggregated metrics.
- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `POST /api/auth/guest`, `GET /api/auth/me` — Session management.
- `GET /api/settings`, `PUT /api/settings` — Accessibility & recognition preferences.
- `WS /ws/recognition` — Real-time WebSocket landmark inference stream.

---

## Privacy Considerations & Known Limitations

- **Privacy**: Webcam frames and microphone audio are processed in the browser. Raw camera footage and audio recordings are not stored on the backend by default. Browser Web Speech Recognition may route audio through the browser vendor's speech service.
- **Model Readiness**: Real-time gesture recognition requires training on a verified ISL dataset; without trained `.joblib` or `.keras` model files in `models/`, the translator runs hand tracking and clearly reports `"Hand tracking is active. Gesture recognition requires a trained ISL model."`
- **ISL Media Assets**: Sign video files are not pre-bundled unless verified human-recorded ISL assets are added to `frontend/public/sign-assets/` and registered in `sign_assets`.
- **Translation Scope**: Dynamic recognition targets isolated ISL words, and Text-to-Sign performs word-by-word asset lookup rather than full natural ISL syntactic grammar generation.

---

## Deployment Instructions

1. **Frontend (Vercel)**:
   - Deploy `frontend/` with build command `npm run build` and output directory `dist`.
   - `frontend/vercel.json` handles SPA routing rewrites.
   - Set `VITE_API_BASE_URL` (HTTPS backend URL) and `VITE_WS_BASE_URL` (`wss://` backend URL).
   - *Note*: Vercel does not host persistent Python WebSocket servers; host the FastAPI backend separately.
2. **Backend (Render / Railway / Fly.io / Docker)**:
   - Use `backend/Dockerfile` or `docker-compose.yml`.
   - Set a strong random `SECRET_KEY`, `COOKIE_SECURE=true`, `CORS_ORIGINS=https://your-vercel-app.vercel.app`, and mount persistent storage for SQLite or configure PostgreSQL `DATABASE_URL`.

---

## Troubleshooting & Future Enhancements

### Troubleshooting
- **Keras permission error on restricted home directories**: Set `KERAS_HOME` to a writable directory inside the project (handled automatically by `scripts/start-dev.ps1` and `backend/app/core/config.py`).
- **Webcam permission denied**: Allow camera access in browser site permissions and click **Start Camera** again.
- **Port 5173 or 8000 already in use**: Run `.\scripts\stop-dev.ps1` and re-run `.\scripts\start-dev.ps1`.

### Future Enhancements
- Collect multi-signer verified ISL datasets across regional variations and train production static + LSTM models.
- Attach verified human-recorded ISL video assets or a rigged 3D/SVG avatar implementing `SignAvatarRendererProps`.
- Expand temporal recognition to continuous ISL gloss sequences with pose and facial expression cues.
