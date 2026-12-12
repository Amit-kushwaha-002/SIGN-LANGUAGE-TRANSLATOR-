import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Camera,
  CheckCircle2,
  Cpu,
  GraduationCap,
  History,
  MessageSquareText,
  Mic,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import type {
  HealthResponse,
  ModelsStatusResponse,
  StatisticsResponse,
  TranslationRecord,
} from '../types';

export function DashboardPage() {
  const { session } = useAuth();
  const [stats, setStats] = useState<StatisticsResponse | null>(null);
  const [recent, setRecent] = useState<TranslationRecord[]>([]);
  const [models, setModels] = useState<ModelsStatusResponse | null>(null);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [cameraCapable, setCameraCapable] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [st, hist, mod, hlth] = await Promise.all([
          api.getStatistics(),
          api.getHistory({ limit: 5 }),
          api.getModelsStatus(),
          api.getHealth(),
        ]);
        if (!active) return;
        setStats(st);
        setRecent(hist.slice(0, 5));
        setModels(mod);
        setHealth(hlth);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load dashboard data.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();

    if (navigator.mediaDevices?.enumerateDevices) {
      navigator.mediaDevices
        .enumerateDevices()
        .then((devs) => {
          if (active) setCameraCapable(devs.some((d) => d.kind === 'videoinput'));
        })
        .catch(() => {
          if (active) setCameraCapable(null);
        });
    }

    return () => {
      active = false;
    };
  }, []);

  const displayName = session.authenticated && session.user
    ? session.user.full_name || session.user.username
    : 'Guest';

  return (
    <div className="space-y-6">
      {/* Welcome & Quick Actions */}
      <div className="border border-border rounded-lg bg-surface p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-text-primary">
            Welcome back, {displayName}
          </h2>
          <p className="text-xs text-text-secondary mt-1">
            Launch real-time ISL translation, practice signs, or review system and model readiness.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/translator"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-accent text-white text-xs font-medium hover:bg-accent-hover"
          >
            <Camera className="w-3.5 h-3.5" />
            Live Translator
          </Link>
          <Link
            to="/text-to-sign"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-border bg-surface text-xs font-medium hover:bg-surface-subtle"
          >
            <MessageSquareText className="w-3.5 h-3.5" />
            Text to Sign
          </Link>
          <Link
            to="/voice-to-sign"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-border bg-surface text-xs font-medium hover:bg-surface-subtle"
          >
            <Mic className="w-3.5 h-3.5" />
            Voice to Sign
          </Link>
        </div>
      </div>

      {error && (
        <div className="border border-danger/30 bg-red-500/10 text-danger rounded-md px-4 py-3 text-xs">
          {error}
        </div>
      )}

      {/* Metrics Row (Strictly calculated from stored records) */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="border border-border rounded-lg bg-surface p-4">
          <div className="text-xs text-text-secondary">Saved Translations</div>
          <div className="text-2xl font-semibold text-text-primary mt-1">
            {loading ? '—' : stats?.total_translations ?? 0}
          </div>
          <div className="text-[11px] text-text-secondary mt-1">
            From your stored session history
          </div>
        </div>

        <div className="border border-border rounded-lg bg-surface p-4">
          <div className="text-xs text-text-secondary">Avg. Recognition Confidence</div>
          <div className="text-2xl font-semibold text-text-primary mt-1">
            {loading
              ? '—'
              : stats?.average_confidence !== null && stats?.average_confidence !== undefined
                ? `${Math.round(stats.average_confidence * 100)}%`
                : 'No data'}
          </div>
          <div className="text-[11px] text-text-secondary mt-1">
            Calculated from confidence-tagged records
          </div>
        </div>

        <div className="border border-border rounded-lg bg-surface p-4">
          <div className="text-xs text-text-secondary">Learning Progress</div>
          <div className="text-2xl font-semibold text-text-primary mt-1">
            {loading
              ? '—'
              : `${stats?.learning_completed_count ?? 0} / ${stats?.learning_total_signs ?? 0}`}
          </div>
          <div className="text-[11px] text-text-secondary mt-1">
            Signs marked completed · {stats?.favorites_count ?? 0} bookmarked
          </div>
        </div>

        <div className="border border-border rounded-lg bg-surface p-4">
          <div className="text-xs text-text-secondary">Quiz Attempts</div>
          <div className="text-2xl font-semibold text-text-primary mt-1">
            {loading ? '—' : stats?.quiz_attempts ?? 0}
          </div>
          <div className="text-[11px] text-text-secondary mt-1">
            {stats?.average_quiz_score_pct !== null && stats?.average_quiz_score_pct !== undefined
              ? `Average score: ${stats.average_quiz_score_pct}%`
              : 'Complete a quiz in Learn ISL'}
          </div>
        </div>
      </div>

      {/* System & Model Readiness */}
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="border border-border rounded-lg bg-surface p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-text-primary flex items-center gap-2">
              <Cpu className="w-4 h-4 text-accent" />
              Model Availability
            </span>
            <Link to="/about" className="text-xs text-accent hover:underline">
              Details
            </Link>
          </div>
          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between py-1 border-b border-border">
              <span className="text-text-secondary">MediaPipe Hand Landmarker</span>
              <StatusBadge tone={models?.hand_landmarker_available ? 'success' : 'warning'}>
                {models?.hand_landmarker_available ? 'Ready' : 'Missing'}
              </StatusBadge>
            </div>
            <div className="flex items-center justify-between py-1 border-b border-border">
              <span className="text-text-secondary">Static Classifier (A–Z, 0–9)</span>
              <StatusBadge tone={models?.static.available ? 'success' : 'warning'}>
                {models?.static.available ? `Ready (${models.static.labels.length})` : 'Not Trained'}
              </StatusBadge>
            </div>
            <div className="flex items-center justify-between py-1">
              <span className="text-text-secondary">Dynamic LSTM/GRU</span>
              <StatusBadge tone={models?.dynamic.available ? 'success' : 'warning'}>
                {models?.dynamic.available ? `Ready (${models.dynamic.labels.length})` : 'Not Trained'}
              </StatusBadge>
            </div>
          </div>
        </div>

        <div className="border border-border rounded-lg bg-surface p-4 space-y-3">
          <div className="text-sm font-semibold text-text-primary flex items-center gap-2">
            <Activity className="w-4 h-4 text-accent" />
            Hardware &amp; System Health
          </div>
          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between py-1 border-b border-border">
              <span className="text-text-secondary">Backend API</span>
              <StatusBadge tone={health?.status === 'ok' ? 'success' : 'warning'}>
                {health?.status === 'ok' ? 'Healthy' : 'Checking'}
              </StatusBadge>
            </div>
            <div className="flex items-center justify-between py-1 border-b border-border">
              <span className="text-text-secondary">SQLite Database</span>
              <StatusBadge tone={health?.database === 'connected' ? 'success' : 'danger'}>
                {health?.database ?? 'Unknown'}
              </StatusBadge>
            </div>
            <div className="flex items-center justify-between py-1">
              <span className="text-text-secondary">Camera Device</span>
              <StatusBadge tone={cameraCapable ? 'success' : 'neutral'}>
                {cameraCapable === true
                  ? 'Detected'
                  : cameraCapable === false
                    ? 'Not Detected'
                    : 'Check on Launch'}
              </StatusBadge>
            </div>
          </div>
        </div>

        <div className="border border-border rounded-lg bg-surface p-4 space-y-3">
          <div className="text-sm font-semibold text-text-primary flex items-center gap-2">
            <GraduationCap className="w-4 h-4 text-accent" />
            Quick Learning Path
          </div>
          <p className="text-xs text-text-secondary leading-relaxed">
            Explore the ISL dictionary for Indian Sign Language alphabets, numbers, greetings,
            and emergency phrases.
          </p>
          <div className="flex flex-col gap-2 pt-1">
            <Link
              to="/learn"
              className="inline-flex items-center justify-between px-3 py-2 rounded-md border border-border text-xs font-medium hover:bg-surface-subtle"
            >
              <span>Open Learning Module</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              to="/dictionary"
              className="inline-flex items-center justify-between px-3 py-2 rounded-md border border-border text-xs font-medium hover:bg-surface-subtle"
            >
              <span>Browse Sign Dictionary</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* Analytics Chart + Recent Translations */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="border border-border rounded-lg bg-surface p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-text-primary">
              Translation Activity (Real Records)
            </h3>
          </div>
          {stats && stats.recent_daily_counts.length > 0 ? (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.recent_daily_counts}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#2563EB" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-56 border border-dashed border-border rounded-md flex flex-col items-center justify-center text-center p-4">
              <CheckCircle2 className="w-5 h-5 text-text-secondary mb-2" />
              <p className="text-xs font-medium text-text-primary">No translation activity recorded yet</p>
              <p className="text-[11px] text-text-secondary mt-1">
                Save a translation from Live Translator, Text to Sign, or Voice to Sign to populate
                real usage charts.
              </p>
            </div>
          )}
        </div>

        <div className="border border-border rounded-lg bg-surface p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-text-primary flex items-center gap-2">
              <History className="w-4 h-4 text-accent" />
              Recent Translations
            </h3>
            <Link to="/history" className="text-xs text-accent hover:underline">
              View all
            </Link>
          </div>
          {recent.length > 0 ? (
            <div className="divide-y divide-border">
              {recent.map((item) => (
                <div key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-text-primary truncate">
                      {item.output_text || item.input_text}
                    </div>
                    <div className="text-[11px] text-text-secondary">
                      {item.mode.replace(/_/g, ' ')} ·{' '}
                      {new Date(item.created_at).toLocaleString()}
                    </div>
                  </div>
                  {item.confidence !== null && (
                    <StatusBadge tone="neutral">
                      {Math.round(item.confidence * 100)}%
                    </StatusBadge>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="h-56 border border-dashed border-border rounded-md flex flex-col items-center justify-center text-center p-4">
              <p className="text-xs font-medium text-text-primary">No saved translations yet</p>
              <p className="text-[11px] text-text-secondary mt-1">
                Your saved sign-to-text, text-to-sign, and voice-to-sign sessions will appear here.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
