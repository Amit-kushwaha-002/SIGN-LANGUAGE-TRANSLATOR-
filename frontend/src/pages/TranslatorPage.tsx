import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  Check,
  Copy,
  Download,
  Maximize2,
  Pause,
  Play,
  RefreshCw,
  Save,
  Space,
  Trash2,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { useThemeSettings } from '../context/ThemeSettingsContext';
import { useHandLandmarker } from '../hooks/useHandLandmarker';
import { useRecognitionSocket } from '../hooks/useRecognitionSocket';
import { useSpeechSynthesis } from '../hooks/useSpeechSynthesis';
import { api } from '../services/api';
import type { HandPayload, PredictionResult } from '../types';

export function TranslatorPage() {
  const { settings, updateSettings } = useThemeSettings();
  const speech = useSpeechSynthesis();

  const [recognitionMode, setRecognitionMode] = useState<'static' | 'dynamic'>('static');
  const [rawTokens, setRawTokens] = useState<string[]>([]);
  const [constructedText, setConstructedText] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [sessionStartTs, setSessionStartTs] = useState<number | null>(null);

  const dynamicBufferRef = useRef<HandPayload[][]>([]);
  const videoContainerRef = useRef<HTMLDivElement | null>(null);
  const lastAppendTsRef = useRef<number>(0);

  const rebuildSentence = useCallback(
    async (tokens: string[], action = 'build', value = '', punctuation = '.') => {
      try {
        const res = await api.buildSentence({ tokens, action, value, punctuation });
        setRawTokens(res.raw_sequence);
        setConstructedText(res.constructed_text);
      } catch {
        // Fallback deterministic join if offline
        if (action === 'append' && value) {
          const next = [...tokens, value];
          setRawTokens(next);
          setConstructedText(next.join(' ').replace(/\s+/g, ' ').trim());
        }
      }
    },
    [],
  );

  const handlePrediction = useCallback(
    (pred: PredictionResult) => {
      if (!pred.model_available || !pred.is_confirmed || !pred.label) return;
      const now = Date.now();
      if (now - lastAppendTsRef.current < settings.recognition_cooldown_ms) return;
      lastAppendTsRef.current = now;
      void rebuildSentence(rawTokens, 'append', pred.label);
    },
    [rawTokens, rebuildSentence, settings.recognition_cooldown_ms],
  );

  const {
    socketState,
    modelsStatus,
    lastPrediction,
    sendStaticLandmarks,
    sendDynamicSequence,
    resetSmoother,
  } = useRecognitionSocket(handlePrediction);

  const onHandsFrame = useCallback(
    (hands: HandPayload[]) => {
      if (recognitionMode === 'static') {
        sendStaticLandmarks(
          hands,
          settings.confidence_threshold,
          settings.recognition_cooldown_ms,
        );
      } else {
        if (hands.length > 0) {
          dynamicBufferRef.current.push(hands);
          const targetLen = modelsStatus?.dynamic.sequence_length ?? 30;
          if (dynamicBufferRef.current.length >= targetLen) {
            const seq = dynamicBufferRef.current.slice(-targetLen);
            dynamicBufferRef.current = [];
            sendDynamicSequence(seq, settings.confidence_threshold);
          }
        } else if (dynamicBufferRef.current.length > 0) {
          dynamicBufferRef.current = [];
        }
      }
    },
    [
      modelsStatus?.dynamic.sequence_length,
      recognitionMode,
      sendDynamicSequence,
      sendStaticLandmarks,
      settings.confidence_threshold,
      settings.recognition_cooldown_ms,
    ],
  );

  const {
    videoRef,
    canvasRef,
    cameraStatus,
    errorMessage,
    devices,
    selectedDeviceId,
    setSelectedDeviceId,
    detectedHands,
    fps,
    startCamera,
    stopCamera,
  } = useHandLandmarker({ onHandsFrame, targetFps: 18 });

  useEffect(() => {
    if (cameraStatus === 'active' && sessionStartTs === null) {
      setSessionStartTs(Date.now());
    } else if (cameraStatus === 'idle') {
      setSessionStartTs(null);
      resetSmoother();
    }
  }, [cameraStatus, resetSmoother, sessionStartTs]);

  const activeModel =
    recognitionMode === 'static' ? modelsStatus?.static : modelsStatus?.dynamic;
  const activeModelAvailable = activeModel?.available ?? false;

  const handleFullscreen = () => {
    const el = videoContainerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      void el.requestFullscreen?.();
    } else {
      void document.exitFullscreen?.();
    }
  };

  const handleCopy = async () => {
    if (!constructedText.trim()) return;
    try {
      await navigator.clipboard.writeText(constructedText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleSaveTranslation = async () => {
    if (!constructedText.trim()) return;
    try {
      const durationMs = sessionStartTs ? Date.now() - sessionStartTs : undefined;
      await api.createHistory({
        mode: 'sign_to_text',
        input_text: rawTokens.join(' '),
        recognized_sequence: rawTokens,
        output_text: constructedText,
        confidence: lastPrediction?.confidence || undefined,
        duration_ms: durationMs,
      });
      setSaveMessage('Saved to translation history.');
      window.setTimeout(() => setSaveMessage(null), 2500);
    } catch (err) {
      setSaveMessage(err instanceof Error ? err.message : 'Could not save history.');
    }
  };

  const handleDownloadTranscript = () => {
    if (!constructedText.trim()) return;
    const content = [
      'SignBridge AI — Translation Transcript',
      `Date: ${new Date().toISOString()}`,
      `Raw Recognized Tokens: ${JSON.stringify(rawTokens)}`,
      '',
      'Constructed Text:',
      constructedText,
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `signbridge-transcript-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Top Status & Mode Bar */}
      <div className="border border-border rounded-lg bg-surface p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-border overflow-hidden">
            <button
              type="button"
              onClick={() => setRecognitionMode('static')}
              className={`px-3 py-1.5 text-xs font-medium ${
                recognitionMode === 'static'
                  ? 'bg-accent text-white'
                  : 'bg-surface text-text-secondary hover:text-text-primary'
              }`}
            >
              Static Signs (A–Z, 0–9)
            </button>
            <button
              type="button"
              onClick={() => setRecognitionMode('dynamic')}
              className={`px-3 py-1.5 text-xs font-medium border-l border-border ${
                recognitionMode === 'dynamic'
                  ? 'bg-accent text-white'
                  : 'bg-surface text-text-secondary hover:text-text-primary'
              }`}
            >
              Dynamic Words (LSTM/GRU)
            </button>
          </div>

          <StatusBadge tone={socketState === 'connected' ? 'success' : 'warning'}>
            WS: {socketState}
          </StatusBadge>
          <StatusBadge tone={activeModelAvailable ? 'success' : 'warning'}>
            {activeModelAvailable
              ? `Model Ready (${activeModel?.labels.length ?? 0} labels)`
              : 'Model Not Trained'}
          </StatusBadge>
        </div>

        <div className="text-xs text-text-secondary">
          Threshold: <span className="font-mono">{Math.round(settings.confidence_threshold * 100)}%</span>{' '}
          · Cooldown: <span className="font-mono">{settings.recognition_cooldown_ms}ms</span>
        </div>
      </div>

      {/* Main Two-Column Layout */}
      <div className="grid lg:grid-cols-12 gap-5">
        {/* Left Column: Camera + Landmark Overlay */}
        <div className="lg:col-span-7 space-y-3">
          <div
            ref={videoContainerRef}
            className="border border-border rounded-lg bg-surface overflow-hidden"
          >
            <div className="px-4 py-2.5 border-b border-border flex flex-wrap items-center justify-between gap-2 bg-surface-subtle/40">
              <div className="flex items-center gap-2 text-xs font-medium">
                <span>Live Webcam Feed</span>
                <StatusBadge tone={detectedHands.length > 0 ? 'success' : 'neutral'}>
                  {detectedHands.length === 0
                    ? 'No hands detected'
                    : `${detectedHands.length} hand${detectedHands.length > 1 ? 's' : ''} (${detectedHands
                        .map((h) => h.handedness)
                        .join(', ')})`}
                </StatusBadge>
              </div>
              <div className="flex items-center gap-3 text-xs text-text-secondary font-mono">
                <span>{fps} FPS</span>
                <button
                  type="button"
                  onClick={handleFullscreen}
                  className="p-1 rounded hover:bg-surface-subtle text-text-secondary hover:text-text-primary"
                  aria-label="Toggle fullscreen camera view"
                >
                  <Maximize2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="relative aspect-video bg-black flex items-center justify-center overflow-hidden">
              <video
                ref={videoRef}
                playsInline
                muted
                className={`w-full h-full object-cover ${
                  settings.mirror_camera ? '-scale-x-100' : ''
                } ${cameraStatus === 'active' ? 'opacity-100' : 'opacity-0'}`}
              />
              <canvas
                ref={canvasRef}
                className={`absolute inset-0 w-full h-full object-cover pointer-events-none ${
                  settings.mirror_camera ? '-scale-x-100' : ''
                }`}
              />

              {cameraStatus !== 'active' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-canvas/95">
                  {cameraStatus === 'initializing' ? (
                    <div className="space-y-2">
                      <RefreshCw className="w-7 h-7 text-accent animate-spin mx-auto" />
                      <p className="text-sm font-medium text-text-primary">
                        Starting camera and loading MediaPipe HandLandmarker...
                      </p>
                    </div>
                  ) : errorMessage ? (
                    <div className="max-w-md space-y-2">
                      <AlertTriangle className="w-7 h-7 text-warning mx-auto" />
                      <p className="text-sm font-medium text-text-primary">Camera Unavailable</p>
                      <p className="text-xs text-text-secondary">{errorMessage}</p>
                    </div>
                  ) : (
                    <div className="max-w-sm space-y-2">
                      <Camera className="w-8 h-8 text-accent mx-auto" />
                      <p className="text-sm font-medium text-text-primary">
                        Camera Ready to Start
                      </p>
                      <p className="text-xs text-text-secondary">
                        Click Start Camera to enable real-time 21-point hand landmark tracking in your
                        browser.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Camera Controls */}
            <div className="p-3.5 border-t border-border flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {cameraStatus === 'active' ? (
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-danger text-white text-xs font-medium hover:opacity-90"
                  >
                    <CameraOff className="w-4 h-4" />
                    Stop Camera
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void startCamera()}
                    disabled={cameraStatus === 'initializing'}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-accent text-white text-xs font-medium hover:bg-accent-hover disabled:opacity-50"
                  >
                    <Camera className="w-4 h-4" />
                    Start Camera
                  </button>
                )}

                <label className="inline-flex items-center gap-2 text-xs text-text-secondary px-2 py-1.5 rounded-md border border-border cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.mirror_camera}
                    onChange={(e) => void updateSettings({ mirror_camera: e.target.checked })}
                    className="rounded border-border"
                  />
                  Mirror Camera
                </label>
              </div>

              {devices.length > 0 && (
                <div className="flex items-center gap-2 text-xs">
                  <label htmlFor="camera-select" className="text-text-secondary">
                    Camera:
                  </label>
                  <select
                    id="camera-select"
                    value={selectedDeviceId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setSelectedDeviceId(nextId);
                      if (cameraStatus === 'active') {
                        void startCamera(nextId);
                      }
                    }}
                    className="border border-border rounded-md bg-surface px-2 py-1.5 text-text-primary max-w-[200px]"
                  >
                    {devices.map((d, idx) => (
                      <option key={d.deviceId || idx} value={d.deviceId}>
                        {d.label || `Camera ${idx + 1}`}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>

          {!activeModelAvailable && (
            <div className="border border-amber-500/30 bg-amber-500/10 rounded-lg p-3.5 flex items-start gap-2.5 text-xs">
              <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-medium text-text-primary">
                  Hand tracking is active. Gesture recognition requires a trained ISL model.
                </p>
                <p className="text-text-secondary">
                  MediaPipe extracts real 21-point landmarks for up to two hands. To enable{' '}
                  {recognitionMode} classification, collect labeled ISL samples and run{' '}
                  <code className="font-mono">
                    {recognitionMode === 'static'
                      ? 'python ai/training/train_static.py'
                      : 'python ai/training/train_dynamic.py'}
                  </code>
                  .
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Recognition, Sentence Formation & Speech */}
        <div className="lg:col-span-5 space-y-4">
          {/* Current Sign & Confidence */}
          <div className="border border-border rounded-lg bg-surface p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-text-secondary uppercase tracking-wider">
                Current Recognized Sign
              </span>
              <span className="text-xs font-mono text-text-secondary">
                {lastPrediction?.confidence
                  ? `${Math.round(lastPrediction.confidence * 100)}% confidence`
                  : '—'}
              </span>
            </div>

            <div className="flex items-baseline justify-between gap-2">
              <div className="text-2xl font-bold text-text-primary">
                {!activeModelAvailable
                  ? 'Model Required'
                  : lastPrediction?.is_unknown
                    ? 'Unknown Gesture'
                    : lastPrediction?.label ?? (detectedHands.length ? 'Tracking...' : 'Waiting')}
              </div>
              {lastPrediction?.is_confirmed && <StatusBadge tone="success">Confirmed</StatusBadge>}
            </div>

            <div className="h-2 rounded-full bg-surface-subtle overflow-hidden">
              <div
                className="h-full bg-accent transition-all"
                style={{ width: `${Math.round((lastPrediction?.confidence ?? 0) * 100)}%` }}
              />
            </div>

            <p className="text-xs text-text-secondary">
              {lastPrediction?.status_message ??
                (activeModelAvailable
                  ? 'Show an ISL sign in front of the camera.'
                  : 'Hand tracking is active. Gesture recognition requires a trained ISL model.')}
            </p>
          </div>

          {/* Constructed Sentence & Controls */}
          <div className="border border-border rounded-lg bg-surface p-4 space-y-3">
            <div className="flex items-center justify-between">
              <label
                htmlFor="constructed-sentence"
                className="text-xs font-medium text-text-secondary uppercase tracking-wider"
              >
                Constructed Sentence Output
              </label>
              <span className="text-[11px] text-text-secondary">
                Tokens: {rawTokens.length}
              </span>
            </div>

            <textarea
              id="constructed-sentence"
              rows={4}
              value={constructedText}
              onChange={(e) => setConstructedText(e.target.value)}
              placeholder="Confirmed signs appear here, or type/edit text manually for speech output..."
              className="w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text-primary resize-y"
            />

            {rawTokens.length > 0 && (
              <div className="text-[11px] text-text-secondary font-mono bg-surface-subtle rounded px-2.5 py-1.5 overflow-x-auto">
                Raw sequence: {JSON.stringify(rawTokens)}
              </div>
            )}

            {/* Sentence Editing Controls */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void rebuildSentence(rawTokens, 'space')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-border text-xs hover:bg-surface-subtle"
              >
                <Space className="w-3.5 h-3.5" />
                Space
              </button>
              <button
                type="button"
                onClick={() => void rebuildSentence(rawTokens, 'punctuate', '', '.')}
                className="px-2.5 py-1.5 rounded-md border border-border text-xs hover:bg-surface-subtle"
              >
                Period (.)
              </button>
              <button
                type="button"
                onClick={() => void rebuildSentence(rawTokens, 'punctuate', '', '?')}
                className="px-2.5 py-1.5 rounded-md border border-border text-xs hover:bg-surface-subtle"
              >
                Question (?)
              </button>
              <button
                type="button"
                onClick={() => void rebuildSentence(rawTokens, 'delete_last')}
                disabled={rawTokens.length === 0}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-border text-xs hover:bg-surface-subtle disabled:opacity-40"
              >
                <Undo2 className="w-3.5 h-3.5" />
                Undo Sign
              </button>
              <button
                type="button"
                onClick={() => {
                  setRawTokens([]);
                  setConstructedText('');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-border text-xs text-danger hover:bg-red-500/10"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear
              </button>
            </div>

            {/* Speech & Export Controls */}
            <div className="pt-2 border-t border-border flex flex-wrap gap-2">
              {speech.speaking ? (
                <>
                  <button
                    type="button"
                    onClick={speech.paused ? speech.resume : speech.pause}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-accent text-white text-xs font-medium"
                  >
                    {speech.paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                    {speech.paused ? 'Resume' : 'Pause'}
                  </button>
                  <button
                    type="button"
                    onClick={speech.stop}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border text-xs font-medium hover:bg-surface-subtle"
                  >
                    <VolumeX className="w-3.5 h-3.5" />
                    Stop Speech
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => speech.speak(constructedText)}
                  disabled={!speech.isSupported || !constructedText.trim()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-accent text-white text-xs font-medium hover:bg-accent-hover disabled:opacity-40"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  Speak Output
                </button>
              )}

              <button
                type="button"
                onClick={() => void handleCopy()}
                disabled={!constructedText.trim()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border text-xs font-medium hover:bg-surface-subtle disabled:opacity-40"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>

              <button
                type="button"
                onClick={() => void handleSaveTranslation()}
                disabled={!constructedText.trim()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border text-xs font-medium hover:bg-surface-subtle disabled:opacity-40"
              >
                <Save className="w-3.5 h-3.5" />
                Save
              </button>

              <button
                type="button"
                onClick={handleDownloadTranscript}
                disabled={!constructedText.trim()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border text-xs font-medium hover:bg-surface-subtle disabled:opacity-40"
              >
                <Download className="w-3.5 h-3.5" />
                Transcript
              </button>
            </div>

            {!speech.isSupported && (
              <p className="text-[11px] text-warning">
                Speech synthesis is unsupported in this browser.
              </p>
            )}
            {saveMessage && (
              <p className="text-xs text-success font-medium">{saveMessage}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
