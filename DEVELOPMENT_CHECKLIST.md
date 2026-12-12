# SignBridge AI — Development Checklist

- [x] Phase 1: Inspect environment and initialize repository
- [x] Phase 2: Build complete frontend design system and application pages (all 12 routes)
- [x] Phase 3: Implement backend, database (9 relational tables), and authentication (Argon2id + JWT HTTP-only cookies + Guest mode)
- [x] Phase 4: Connect frontend and backend (REST + WebSocket via Vite proxy & CORS)
- [x] Phase 5: Implement real-time webcam and hand tracking (Browser MediaDevices + `@mediapipe/tasks-vision` HandLandmarker with local WASM & `hand_landmarker.task`)
- [x] Phase 6: Implement static and dynamic AI pipelines (data collection, validation, preprocessing, RF/SVM & TensorFlow LSTM/GRU training, evaluation)
- [x] Phase 7: Integrate model manager & honest missing-model reporting (ready to load trained `.joblib` / `.keras` files when collected & trained)
- [x] Phase 8: Implement speech synthesis and speech recognition (`en-IN` / `hi-IN`)
- [x] Phase 9: Implement verified text-to-sign and voice-to-sign playback (with explicit unavailable status for unbundled ISL video assets)
- [x] Phase 10: Implement learning, dictionary, history, and settings
- [x] Phase 11: Run automated tests (`pytest` 12/12, `vitest` 4/4, `tsc --noEmit`, `vite build`, live HTTP/WebSocket proxy verification)
- [ ] Phase 12: Live Chrome visual inspection (blocked in session: host Chrome remote debugging `DevToolsActivePort` not enabled)
- [x] Phase 13: Complete documentation and deployment configuration
