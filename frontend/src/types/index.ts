export type ThemeMode = 'light' | 'dark' | 'system';
export type FontSizeMode = 'small' | 'medium' | 'large';
export type TranslationMode = 'sign_to_text' | 'text_to_sign' | 'voice_to_sign';

export interface User {
  id: number;
  email: string;
  username: string;
  full_name: string;
  role: string;
  created_at: string;
}

export interface AuthSession {
  authenticated: boolean;
  mode: 'authenticated' | 'guest';
  guest_session_id?: string | null;
  user?: User | null;
}

export interface UserSettings {
  theme: ThemeMode;
  font_size: FontSizeMode;
  high_contrast: boolean;
  reduced_motion: boolean;
  confidence_threshold: number;
  recognition_cooldown_ms: number;
  mirror_camera: boolean;
  preferred_voice: string;
  speech_rate: number;
  speech_volume: number;
  save_history: boolean;
}

export interface LandmarkPoint {
  x: number;
  y: number;
  z: number;
}

export interface HandPayload {
  handedness: 'Left' | 'Right';
  landmarks: LandmarkPoint[];
}

export interface ModelDetail {
  available: boolean;
  model_name: string;
  architecture: string | null;
  feature_dim: number;
  sequence_length?: number;
  labels: string[];
  metrics: {
    evaluated_on: string;
    split_strategy: string;
    train_samples: number;
    test_samples: number;
    accuracy: number;
    precision_weighted: number;
    recall_weighted: number;
    f1_weighted: number;
    confusion_matrix: number[][];
  } | null;
  dataset_info: Record<string, unknown> | null;
  trained_at: string | null;
  message: string;
}

export interface ModelsStatusResponse {
  hand_landmarker_available: boolean;
  hand_landmarker_path: string;
  static: ModelDetail;
  dynamic: ModelDetail;
}

export interface HealthResponse {
  status: string;
  service: string;
  environment: string;
  database: string;
  models: {
    hand_landmarker: boolean;
    static: boolean;
    dynamic: boolean;
  };
  timestamp: string;
}

export interface PredictionResult {
  model_available: boolean;
  model_type: string;
  detected_hands: number;
  label: string | null;
  confidence: number;
  is_confirmed: boolean;
  is_unknown: boolean;
  status_message: string;
  top_candidates: Array<{ label: string; confidence: number }>;
}

export interface SignAsset {
  id: number;
  asset_type: string;
  asset_path: string | null;
  source: string;
  license: string;
  verification_status: 'verified' | 'pending' | 'unavailable';
  notes: string;
}

export interface SignRecord {
  id: number;
  slug: string;
  word: string;
  language: string;
  category: string;
  alphabet_letter: string;
  description: string;
  hand_shape_notes: string;
  two_handed: boolean;
  difficulty: string;
  is_verified: boolean;
  is_favorite: boolean;
  progress_status: 'not_started' | 'practicing' | 'completed';
  practice_count: number;
  best_confidence: number | null;
  assets: SignAsset[];
  related_signs: Array<{ id: number; slug: string; word: string; category: string }>;
}

export interface SignStepAsset {
  token: string;
  matched_sign_id: number | null;
  word: string;
  category: string | null;
  match_type: 'verified_sign' | 'fingerspelling_sign' | 'unsupported';
  asset_type: string;
  asset_path: string | null;
  verification_status: 'verified' | 'pending' | 'unavailable';
  source: string;
  license: string;
  notes: string;
}

export interface TextToSignResponse {
  input_text: string;
  note: string;
  total_tokens: number;
  available_assets_count: number;
  steps: SignStepAsset[];
}

export interface TranslationRecord {
  id: number;
  mode: TranslationMode;
  input_text: string;
  recognized_sequence: string[] | null;
  output_text: string;
  confidence: number | null;
  duration_ms: number | null;
  created_at: string;
}

export interface StatisticsResponse {
  total_translations: number;
  by_mode: Record<string, number>;
  average_confidence: number | null;
  recent_daily_counts: Array<{ date: string; count: number }>;
  learning_completed_count: number;
  learning_total_signs: number;
  favorites_count: number;
  quiz_attempts: number;
  average_quiz_score_pct: number | null;
}

export interface QuizResultRecord {
  id: number;
  category: string;
  score: number;
  total_questions: number;
  details_json: Record<string, unknown> | null;
  created_at: string;
}
