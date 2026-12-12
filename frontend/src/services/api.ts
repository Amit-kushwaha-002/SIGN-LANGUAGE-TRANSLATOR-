import type {
  AuthSession,
  HealthResponse,
  ModelsStatusResponse,
  PredictionResult,
  QuizResultRecord,
  SignRecord,
  StatisticsResponse,
  TextToSignResponse,
  TranslationMode,
  TranslationRecord,
  UserSettings,
} from '../types';

const ENV_API_URL = import.meta.env.VITE_API_BASE_URL as string | undefined;
const API_BASE =
  ENV_API_URL && !import.meta.env.DEV ? ENV_API_URL.replace(/\/+$/, '') : '';

export function getWebSocketUrl(path = '/ws/recognition'): string {
  const envWs = import.meta.env.VITE_WS_BASE_URL as string | undefined;
  if (envWs && !import.meta.env.DEV) {
    return `${envWs.replace(/\/+$/, '')}${path}`;
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}${path}`;
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      if (errBody?.detail) {
        detail = typeof errBody.detail === 'string' ? errBody.detail : JSON.stringify(errBody.detail);
      }
    } catch {
      // Ignore non-JSON error responses
    }
    throw new ApiError(res.status, detail);
  }

  return (await res.json()) as T;
}

export const api = {
  getHealth: () => request<HealthResponse>('/api/health'),
  getModelsStatus: () => request<ModelsStatusResponse>('/api/models/status'),

  getMe: () => request<AuthSession>('/api/auth/me'),
  register: (payload: {
    email: string;
    username: string;
    full_name: string;
    password: string;
  }) =>
    request<AuthSession>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  login: (payload: { identifier: string; password: string }) =>
    request<AuthSession>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  logout: () => request<{ logged_out: boolean }>('/api/auth/logout', { method: 'POST' }),
  startGuest: () => request<AuthSession>('/api/auth/guest', { method: 'POST' }),

  getSettings: () => request<UserSettings>('/api/settings'),
  updateSettings: (payload: UserSettings) =>
    request<UserSettings>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  predictStatic: (payload: {
    hands: unknown[];
    confidence_threshold: number;
    cooldown_ms: number;
    use_smoothing?: boolean;
  }) =>
    request<PredictionResult>('/api/predict/static', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  predictDynamic: (payload: { frames: unknown[][]; confidence_threshold: number }) =>
    request<PredictionResult>('/api/predict/dynamic', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  buildSentence: (payload: {
    tokens: string[];
    action: string;
    value?: string;
    punctuation?: string;
  }) =>
    request<{ raw_sequence: string[]; constructed_text: string; grammar_note: string }>(
      '/api/sentence/build',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  translateText: (payload: {
    text: string;
    allow_fingerspelling_fallback?: boolean;
    save_history?: boolean;
    mode?: 'text_to_sign' | 'voice_to_sign';
  }) =>
    request<TextToSignResponse>('/api/translate/text', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getSigns: (params: {
    search?: string;
    category?: string;
    letter?: string;
    favorites_only?: boolean;
  } = {}) => {
    const sp = new URLSearchParams();
    if (params.search) sp.set('search', params.search);
    if (params.category && params.category !== 'all') sp.set('category', params.category);
    if (params.letter && params.letter !== 'all') sp.set('letter', params.letter);
    if (params.favorites_only) sp.set('favorites_only', 'true');
    const qs = sp.toString();
    return request<SignRecord[]>(`/api/signs${qs ? `?${qs}` : ''}`);
  },
  getSign: (id: number) => request<SignRecord>(`/api/signs/${id}`),
  toggleFavorite: (id: number) =>
    request<{ sign_id: number; is_favorite: boolean }>(`/api/signs/${id}/favorite`, {
      method: 'POST',
    }),
  recordPractice: (payload: {
    sign_id: number;
    status: 'not_started' | 'practicing' | 'completed';
    confidence?: number;
  }) =>
    request('/api/learning/practice', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  submitQuiz: (payload: {
    category: string;
    score: number;
    total_questions: number;
    details?: Record<string, unknown>;
  }) =>
    request<QuizResultRecord>('/api/learning/quiz', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getQuizResults: () => request<QuizResultRecord[]>('/api/learning/quiz'),

  getHistory: (params: {
    mode?: string;
    search?: string;
    date_from?: string;
    date_to?: string;
    limit?: number;
  } = {}) => {
    const sp = new URLSearchParams();
    if (params.mode && params.mode !== 'all') sp.set('mode', params.mode);
    if (params.search) sp.set('search', params.search);
    if (params.date_from) sp.set('date_from', params.date_from);
    if (params.date_to) sp.set('date_to', params.date_to);
    if (params.limit) sp.set('limit', String(params.limit));
    const qs = sp.toString();
    return request<TranslationRecord[]>(`/api/history${qs ? `?${qs}` : ''}`);
  },
  createHistory: (payload: {
    mode: TranslationMode;
    input_text: string;
    recognized_sequence?: string[];
    output_text: string;
    confidence?: number;
    duration_ms?: number;
  }) =>
    request<TranslationRecord>('/api/history', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteHistory: (id: number) =>
    request<{ deleted: boolean; id: number }>(`/api/history/${id}`, { method: 'DELETE' }),
  clearHistory: () =>
    request<{ cleared: boolean; deleted_count: number }>('/api/history', { method: 'DELETE' }),
  getStatistics: () => request<StatisticsResponse>('/api/statistics'),
};
