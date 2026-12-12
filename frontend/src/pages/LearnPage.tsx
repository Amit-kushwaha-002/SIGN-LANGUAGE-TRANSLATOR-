import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  Camera,
  CheckCircle2,
  HelpCircle,
  Search,
  VideoOff,
} from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { useHandLandmarker } from '../hooks/useHandLandmarker';
import { api } from '../services/api';
import type { ModelsStatusResponse, QuizResultRecord, SignRecord } from '../types';

const CATEGORIES = [
  { id: 'all', label: 'All Categories' },
  { id: 'alphabets', label: 'Alphabets' },
  { id: 'numbers', label: 'Numbers' },
  { id: 'greetings', label: 'Greetings' },
  { id: 'common_words', label: 'Common Words' },
  { id: 'daily_communication', label: 'Daily Communication' },
  { id: 'emergency', label: 'Emergency Signs' },
];

export function LearnPage() {
  const [signs, setSigns] = useState<SignRecord[]>([]);
  const [models, setModels] = useState<ModelsStatusResponse | null>(null);
  const [quizHistory, setQuizHistory] = useState<QuizResultRecord[]>([]);
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedSign, setSelectedSign] = useState<SignRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'lessons' | 'quiz'>('lessons');

  // Quiz state
  const [quizActive, setQuizActive] = useState(false);
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizScore, setQuizScore] = useState(0);
  const [quizFeedback, setQuizFeedback] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [signRows, modStatus, quizzes] = await Promise.all([
        api.getSigns({ category, search }),
        api.getModelsStatus(),
        api.getQuizResults(),
      ]);
      setSigns(signRows);
      setModels(modStatus);
      setQuizHistory(quizzes);
      if (signRows.length > 0) {
        setSelectedSign((prev) =>
          prev ? signRows.find((s) => s.id === prev.id) ?? signRows[0] : signRows[0],
        );
      } else {
        setSelectedSign(null);
      }
    } finally {
      setLoading(false);
    }
  }, [category, search]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const { videoRef, canvasRef, cameraStatus, startCamera, stopCamera } = useHandLandmarker();

  const handleToggleFavorite = async (sign: SignRecord) => {
    const res = await api.toggleFavorite(sign.id);
    setSigns((prev) =>
      prev.map((s) => (s.id === sign.id ? { ...s, is_favorite: res.is_favorite } : s)),
    );
    if (selectedSign?.id === sign.id) {
      setSelectedSign({ ...selectedSign, is_favorite: res.is_favorite });
    }
  };

  const handleMarkProgress = async (
    sign: SignRecord,
    status: 'practicing' | 'completed',
  ) => {
    await api.recordPractice({ sign_id: sign.id, status });
    await loadData();
  };

  const canPracticeSignWithModel = useMemo(() => {
    if (!selectedSign || !models) return false;
    const labelLower = selectedSign.word.toLowerCase();
    const inStatic = models.static.available && models.static.labels.some((l) => l.toLowerCase() === labelLower);
    const inDynamic = models.dynamic.available && models.dynamic.labels.some((l) => l.toLowerCase() === labelLower);
    return inStatic || inDynamic;
  }, [models, selectedSign]);

  // Build deterministic quiz questions from loaded verified dictionary signs
  const quizQuestions = useMemo(() => {
    const pool = signs.slice(0, 5);
    return pool.map((target, idx) => {
      const distractors = signs
        .filter((s) => s.id !== target.id)
        .slice(idx, idx + 3)
        .map((s) => s.word);
      const options = [target.word, ...distractors].sort();
      return {
        sign: target,
        options,
      };
    });
  }, [signs]);

  const handleQuizAnswer = async (choice: string) => {
    const current = quizQuestions[quizIndex];
    if (!current) return;
    const isCorrect = choice === current.sign.word;
    const nextScore = isCorrect ? quizScore + 1 : quizScore;
    setQuizScore(nextScore);
    setQuizFeedback(
      isCorrect ? `Correct! "${current.sign.word}"` : `Expected "${current.sign.word}"`,
    );

    if (quizIndex + 1 >= quizQuestions.length) {
      setQuizActive(false);
      await api.submitQuiz({
        category,
        score: nextScore,
        total_questions: quizQuestions.length,
      });
      await loadData();
    } else {
      window.setTimeout(() => {
        setQuizIndex((i) => i + 1);
        setQuizFeedback(null);
      }, 650);
    }
  };

  const completedCount = signs.filter((s) => s.progress_status === 'completed').length;

  return (
    <div className="space-y-5">
      {/* Header & Mode Switch */}
      <div className="border border-border rounded-lg bg-surface p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-text-primary">
            Indian Sign Language Learning Module
          </h2>
          <p className="text-xs text-text-secondary mt-0.5">
            {completedCount} of {signs.length} signs completed in current filter.
          </p>
        </div>

        <div className="inline-flex rounded-md border border-border overflow-hidden">
          <button
            type="button"
            onClick={() => setTab('lessons')}
            className={`px-3.5 py-1.5 text-xs font-medium ${
              tab === 'lessons'
                ? 'bg-accent text-white'
                : 'bg-surface text-text-secondary hover:text-text-primary'
            }`}
          >
            Lessons &amp; Practice
          </button>
          <button
            type="button"
            onClick={() => setTab('quiz')}
            className={`px-3.5 py-1.5 text-xs font-medium border-l border-border ${
              tab === 'quiz'
                ? 'bg-accent text-white'
                : 'bg-surface text-text-secondary hover:text-text-primary'
            }`}
          >
            Knowledge Quiz
          </button>
        </div>
      </div>

      {/* Category & Search Filters */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium border ${
                category === cat.id
                  ? 'bg-accent text-white border-accent'
                  : 'bg-surface text-text-secondary border-border hover:text-text-primary'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="relative sm:w-64">
          <Search className="w-4 h-4 text-text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ISL signs..."
            aria-label="Search ISL signs"
            className="w-full pl-9 pr-3 py-1.5 rounded-md border border-border bg-surface text-xs text-text-primary"
          />
        </div>
      </div>

      {tab === 'lessons' ? (
        <div className="grid lg:grid-cols-12 gap-5">
          {/* Sign List */}
          <div className="lg:col-span-5 border border-border rounded-lg bg-surface divide-y divide-border max-h-[560px] overflow-y-auto">
            {loading ? (
              <div className="p-6 text-xs text-text-secondary">Loading ISL curriculum...</div>
            ) : signs.length === 0 ? (
              <div className="p-6 text-xs text-text-secondary">
                No ISL signs matched your search filter.
              </div>
            ) : (
              signs.map((sign) => {
                const isSelected = selectedSign?.id === sign.id;
                return (
                  <button
                    key={sign.id}
                    type="button"
                    onClick={() => setSelectedSign(sign)}
                    className={`w-full px-4 py-3 text-left flex items-center justify-between gap-3 hover:bg-surface-subtle/60 ${
                      isSelected ? 'bg-accent/5 border-l-2 border-l-accent' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-text-primary flex items-center gap-2">
                        <span>{sign.word}</span>
                        {sign.two_handed && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-surface-subtle text-text-secondary border border-border">
                            2-hand
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-text-secondary capitalize">
                        {sign.category.replace(/_/g, ' ')} · Practiced {sign.practice_count}x
                      </div>
                    </div>
                    <StatusBadge
                      tone={
                        sign.progress_status === 'completed'
                          ? 'success'
                          : sign.progress_status === 'practicing'
                            ? 'accent'
                            : 'neutral'
                      }
                    >
                      {sign.progress_status.replace(/_/g, ' ')}
                    </StatusBadge>
                  </button>
                );
              })
            )}
          </div>

          {/* Detail & Practice Pane */}
          <div className="lg:col-span-7 border border-border rounded-lg bg-surface p-5 space-y-4">
            {selectedSign ? (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs uppercase tracking-wider text-text-secondary">
                      {selectedSign.category.replace(/_/g, ' ')} · {selectedSign.difficulty}
                    </div>
                    <h3 className="text-xl font-bold text-text-primary mt-0.5">
                      {selectedSign.word}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleToggleFavorite(selectedSign)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-medium ${
                      selectedSign.is_favorite
                        ? 'bg-accent/10 border-accent text-accent'
                        : 'border-border text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                    {selectedSign.is_favorite ? 'Bookmarked' : 'Bookmark'}
                  </button>
                </div>

                <p className="text-sm text-text-secondary">{selectedSign.description}</p>
                <div className="text-xs bg-surface-subtle border border-border rounded-md p-3">
                  <span className="font-medium text-text-primary">Hand Shape Notes: </span>
                  <span className="text-text-secondary">{selectedSign.hand_shape_notes}</span>
                </div>

                {/* Verified Media Area */}
                <div className="border border-border rounded-md bg-canvas p-5 text-center">
                  {selectedSign.assets[0]?.verification_status === 'verified' &&
                  selectedSign.assets[0]?.asset_path ? (
                    <video
                      src={selectedSign.assets[0].asset_path}
                      controls
                      className="w-full max-h-64 rounded"
                    />
                  ) : (
                    <div className="space-y-1.5 py-4">
                      <VideoOff className="w-6 h-6 text-text-secondary mx-auto" />
                      <div className="text-xs font-medium text-text-primary">
                        Verified ISL demonstration video is not bundled yet
                      </div>
                      <p className="text-[11px] text-text-secondary max-w-md mx-auto">
                        {selectedSign.assets[0]?.notes}
                      </p>
                    </div>
                  )}
                </div>

                {/* Practice Mode */}
                <div className="border-t border-border pt-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                      AI Practice Mode
                    </h4>
                    <StatusBadge tone={canPracticeSignWithModel ? 'success' : 'warning'}>
                      {canPracticeSignWithModel ? 'Model Supports Sign' : 'Practice Model Unavailable'}
                    </StatusBadge>
                  </div>

                  {canPracticeSignWithModel ? (
                    <div className="space-y-3">
                      <div className="relative aspect-video bg-black rounded-md overflow-hidden">
                        <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
                        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />
                      </div>
                      <div className="flex gap-2">
                        {cameraStatus === 'active' ? (
                          <button
                            type="button"
                            onClick={stopCamera}
                            className="px-3 py-1.5 rounded-md bg-danger text-white text-xs font-medium"
                          >
                            Stop Practice Camera
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void startCamera()}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-accent text-white text-xs font-medium"
                          >
                            <Camera className="w-3.5 h-3.5" />
                            Start Practice Camera
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="border border-amber-500/30 bg-amber-500/10 rounded-md p-3 flex items-start gap-2 text-xs">
                      <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
                      <span className="text-text-secondary">
                        Live AI practice verification for &ldquo;{selectedSign.word}&rdquo; is disabled
                        because no trained ISL model currently includes this class label.
                      </span>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => void handleMarkProgress(selectedSign, 'practicing')}
                      className="px-3 py-1.5 rounded-md border border-border text-xs font-medium hover:bg-surface-subtle"
                    >
                      Log Practice
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleMarkProgress(selectedSign, 'completed')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-success text-white text-xs font-medium hover:opacity-90"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Mark Completed
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="text-xs text-text-secondary py-10 text-center">
                Select a sign from the list to view details.
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Quiz Tab */
        <div className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 border border-border rounded-lg bg-surface p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-text-primary flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-accent" />
                ISL Vocabulary Quiz
              </h3>
              {quizActive && (
                <span className="text-xs font-mono text-text-secondary">
                  Question {quizIndex + 1} / {quizQuestions.length} · Score: {quizScore}
                </span>
              )}
            </div>

            {quizActive && quizQuestions[quizIndex] ? (
              <div className="space-y-4">
                <div className="border border-border rounded-md p-4 bg-canvas">
                  <div className="text-xs text-text-secondary mb-1">
                    Identify the ISL sign matching this description:
                  </div>
                  <p className="text-sm font-medium text-text-primary">
                    {quizQuestions[quizIndex].sign.description}
                  </p>
                  <p className="text-xs text-text-secondary mt-2">
                    Category: {quizQuestions[quizIndex].sign.category.replace(/_/g, ' ')} ·{' '}
                    {quizQuestions[quizIndex].sign.two_handed ? 'Two-handed sign' : 'Single-handed sign'}
                  </p>
                </div>

                <div className="grid sm:grid-cols-2 gap-2.5">
                  {quizQuestions[quizIndex].options.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => void handleQuizAnswer(opt)}
                      className="px-4 py-2.5 rounded-md border border-border bg-surface hover:bg-surface-subtle text-sm font-medium text-left"
                    >
                      {opt}
                    </button>
                  ))}
                </div>

                {quizFeedback && (
                  <div className="text-xs font-medium text-accent">{quizFeedback}</div>
                )}
              </div>
            ) : (
              <div className="space-y-3 py-4">
                <p className="text-xs text-text-secondary">
                  Test your knowledge of ISL vocabulary descriptions from the current category filter (
                  {quizQuestions.length} questions).
                </p>
                <button
                  type="button"
                  disabled={quizQuestions.length < 2}
                  onClick={() => {
                    setQuizIndex(0);
                    setQuizScore(0);
                    setQuizFeedback(null);
                    setQuizActive(true);
                  }}
                  className="px-4 py-2 rounded-md bg-accent text-white text-xs font-medium hover:bg-accent-hover disabled:opacity-40"
                >
                  Start Quiz
                </button>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 border border-border rounded-lg bg-surface p-5 space-y-3">
            <h3 className="text-sm font-semibold text-text-primary">Recent Quiz Results</h3>
            {quizHistory.length === 0 ? (
              <p className="text-xs text-text-secondary">No quiz attempts recorded yet.</p>
            ) : (
              <div className="divide-y divide-border">
                {quizHistory.map((q) => (
                  <div key={q.id} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-medium text-text-primary capitalize">
                        {q.category.replace(/_/g, ' ')}
                      </div>
                      <div className="text-[11px] text-text-secondary">
                        {new Date(q.created_at).toLocaleString()}
                      </div>
                    </div>
                    <StatusBadge tone="accent">
                      {q.score} / {q.total_questions}
                    </StatusBadge>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
