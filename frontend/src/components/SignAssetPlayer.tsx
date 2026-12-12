import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  VideoOff,
} from 'lucide-react';
import type { SignStepAsset } from '../types';
import { StatusBadge } from './StatusBadge';

/**
 * Extensible contract for future 3D / skeleton ISL avatar renderers.
 * Current implementation renders verified video/media assets only and never
 * substitutes unverified animations or ASL signs.
 */
export interface SignAvatarRendererProps {
  step: SignStepAsset;
  playbackRate: number;
  isPlaying: boolean;
}

interface SignAssetPlayerProps {
  steps: SignStepAsset[];
  note?: string;
}

export function SignAssetPlayer({ steps, note }: SignAssetPlayerProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<number>(1.0);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    setCurrentIndex(0);
    setIsPlaying(false);
  }, [steps]);

  const activeStep = steps[currentIndex] ?? null;

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
  }, [speed, currentIndex]);

  useEffect(() => {
    if (!isPlaying || !activeStep) return;

    const hasPlayableVideo =
      activeStep.verification_status === 'verified' &&
      Boolean(activeStep.asset_path) &&
      activeStep.asset_type === 'video';

    if (hasPlayableVideo && videoRef.current) {
      void videoRef.current.play().catch(() => setIsPlaying(false));
      return;
    }

    // Step through non-video / unavailable cards predictably on timer when user hits Play
    const timer = window.setTimeout(() => {
      if (currentIndex < steps.length - 1) {
        setCurrentIndex((i) => i + 1);
      } else {
        setIsPlaying(false);
      }
    }, Math.round(1800 / speed));

    return () => window.clearTimeout(timer);
  }, [isPlaying, activeStep, currentIndex, steps.length, speed]);

  if (steps.length === 0) {
    return (
      <div className="border border-dashed border-border rounded-lg p-8 text-center bg-surface-subtle/50">
        <p className="text-sm font-medium text-text-primary">No sign sequence generated yet</p>
        <p className="text-xs text-text-secondary mt-1">
          Enter text or speak a phrase and click Translate to inspect verified ISL sign assets.
        </p>
      </div>
    );
  }

  const progressPct = Math.round(((currentIndex + 1) / steps.length) * 100);
  const hasVerifiedMedia =
    activeStep.verification_status === 'verified' && Boolean(activeStep.asset_path);

  return (
    <div className="space-y-4">
      {note && (
        <div className="text-xs text-text-secondary bg-surface-subtle border border-border rounded-md px-3 py-2 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
          <span>{note}</span>
        </div>
      )}

      {/* Main viewport */}
      <div className="border border-border rounded-lg bg-surface overflow-hidden">
        <div className="px-4 py-3 border-b border-border flex flex-wrap items-center justify-between gap-2 bg-surface-subtle/40">
          <div>
            <span className="text-xs uppercase tracking-wider text-text-secondary">
              Current Sign ({currentIndex + 1} of {steps.length})
            </span>
            <h3 className="text-lg font-semibold text-text-primary">{activeStep.word}</h3>
          </div>
          <StatusBadge
            tone={activeStep.verification_status === 'verified' ? 'success' : 'warning'}
          >
            {activeStep.verification_status === 'verified'
              ? 'Verified ISL Asset'
              : 'Asset Unavailable'}
          </StatusBadge>
        </div>

        <div className="aspect-video bg-canvas flex flex-col items-center justify-center p-6 text-center">
          {hasVerifiedMedia && activeStep.asset_path ? (
            activeStep.asset_type === 'video' ? (
              <video
                ref={videoRef}
                key={activeStep.asset_path}
                src={activeStep.asset_path}
                controls
                onEnded={() => {
                  if (currentIndex < steps.length - 1) {
                    setCurrentIndex((i) => i + 1);
                  } else {
                    setIsPlaying(false);
                  }
                }}
                className="w-full h-full object-contain rounded"
              />
            ) : (
              <img
                src={activeStep.asset_path}
                alt={`ISL sign for ${activeStep.word}`}
                className="max-h-full max-w-full object-contain rounded"
              />
            )
          ) : (
            <div className="max-w-md space-y-2">
              <div className="w-11 h-11 rounded-lg bg-surface-subtle border border-border mx-auto flex items-center justify-center">
                <VideoOff className="w-5 h-5 text-text-secondary" />
              </div>
              <p className="text-sm font-medium text-text-primary">
                Verified ISL media asset not bundled for &ldquo;{activeStep.word}&rdquo;
              </p>
              <p className="text-xs text-text-secondary leading-relaxed">
                {activeStep.notes ||
                  'This word is mapped in the ISL sign registry, awaiting a verified human-recorded ISL video or skeleton avatar asset.'}
              </p>
              <div className="pt-1 text-[11px] text-text-secondary">
                Match type: <span className="font-mono">{activeStep.match_type}</span> · Source:{' '}
                {activeStep.source || 'SignBridge AI ISL Registry'}
              </div>
            </div>
          )}
        </div>

        {/* Progress bar */}
        <div className="h-1.5 bg-surface-subtle w-full">
          <div
            className="h-full bg-accent transition-all"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Controls */}
        <div className="px-4 py-3 border-t border-border flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
              disabled={currentIndex === 0}
              className="p-2 rounded-md border border-border bg-surface hover:bg-surface-subtle disabled:opacity-40"
              aria-label="Previous sign"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-accent text-white text-sm font-medium hover:bg-accent-hover"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {isPlaying ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              onClick={() => setCurrentIndex((i) => Math.min(steps.length - 1, i + 1))}
              disabled={currentIndex >= steps.length - 1}
              className="p-2 rounded-md border border-border bg-surface hover:bg-surface-subtle disabled:opacity-40"
              aria-label="Next sign"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setCurrentIndex(0);
                setIsPlaying(false);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-md border border-border text-xs font-medium hover:bg-surface-subtle"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Replay
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <label htmlFor="sign-playback-speed" className="text-text-secondary">
              Speed:
            </label>
            <select
              id="sign-playback-speed"
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
              className="border border-border rounded-md bg-surface px-2 py-1 text-text-primary"
            >
              <option value={0.5}>0.5x</option>
              <option value={0.75}>0.75x</option>
              <option value={1}>1.0x</option>
              <option value={1.25}>1.25x</option>
              <option value={1.5}>1.5x</option>
            </select>
          </div>
        </div>
      </div>

      {/* Sequence strip */}
      <div>
        <div className="text-xs font-medium text-text-secondary mb-2">
          Translation Sequence ({steps.length} tokens)
        </div>
        <div className="flex flex-wrap gap-2">
          {steps.map((step, idx) => {
            const active = idx === currentIndex;
            return (
              <button
                key={`${step.word}-${idx}`}
                type="button"
                onClick={() => {
                  setCurrentIndex(idx);
                  setIsPlaying(false);
                }}
                className={`px-3 py-1.5 rounded-md border text-xs font-medium transition-colors ${
                  active
                    ? 'bg-accent text-white border-accent'
                    : 'bg-surface text-text-primary border-border hover:bg-surface-subtle'
                }`}
              >
                {idx + 1}. {step.word}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
