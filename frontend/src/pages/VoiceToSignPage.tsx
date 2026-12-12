import { useEffect, useState } from 'react';
import { AlertCircle, ArrowRight, Mic, MicOff, ShieldAlert } from 'lucide-react';
import { SignAssetPlayer } from '../components/SignAssetPlayer';
import { StatusBadge } from '../components/StatusBadge';
import { useThemeSettings } from '../context/ThemeSettingsContext';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import { api } from '../services/api';
import type { TextToSignResponse } from '../types';

export function VoiceToSignPage() {
  const { settings } = useThemeSettings();
  const {
    isSupported,
    listening,
    lang,
    setLang,
    transcript,
    setTranscript,
    interimText,
    error: speechError,
    start,
    stop,
  } = useSpeechRecognition('en-IN');

  const [result, setResult] = useState<TextToSignResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      stop();
    };
  }, [stop]);

  const handleTranslate = async () => {
    const query = transcript.trim();
    if (!query) return;
    setLoading(true);
    setApiError(null);
    try {
      const res = await api.translateText({
        text: query,
        allow_fingerspelling_fallback: true,
        save_history: settings.save_history,
        mode: 'voice_to_sign',
      });
      setResult(res);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Unable to translate speech transcript.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Browser Speech Privacy Notice */}
      <div className="border border-border rounded-lg bg-surface p-3.5 flex items-start gap-2.5 text-xs text-text-secondary">
        <ShieldAlert className="w-4 h-4 text-accent shrink-0 mt-0.5" />
        <span>
          Voice recognition uses your browser&apos;s built-in Web Speech API. Depending on your
          browser vendor, audio recognition may be processed by the browser provider&apos;s remote
          speech service. SignBridge AI does not store raw microphone recordings.
        </span>
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        {/* Voice Controls & Editable Transcript */}
        <div className="lg:col-span-5 border border-border rounded-lg bg-surface p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-text-primary">Voice Input</h2>
            <StatusBadge tone={listening ? 'success' : isSupported ? 'neutral' : 'warning'}>
              {listening ? 'Listening' : isSupported ? 'Ready' : 'Browser Fallback'}
            </StatusBadge>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 text-xs">
              <label htmlFor="voice-lang" className="text-text-secondary">
                Language:
              </label>
              <select
                id="voice-lang"
                value={lang}
                disabled={listening}
                onChange={(e) => setLang(e.target.value as 'en-IN' | 'hi-IN')}
                className="border border-border rounded-md bg-canvas px-2.5 py-1.5 text-text-primary"
              >
                <option value="en-IN">English (India)</option>
                <option value="hi-IN">Hindi (hi-IN)</option>
              </select>
            </div>

            {isSupported && (
              listening ? (
                <button
                  type="button"
                  onClick={stop}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-danger text-white text-xs font-medium"
                >
                  <MicOff className="w-4 h-4" />
                  Stop Recording
                </button>
              ) : (
                <button
                  type="button"
                  onClick={start}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-accent text-white text-xs font-medium hover:bg-accent-hover"
                >
                  <Mic className="w-4 h-4" />
                  Start Recording
                </button>
              )
            )}
          </div>

          {!isSupported && (
            <div className="text-xs text-warning bg-amber-500/10 border border-amber-500/30 rounded-md p-3 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Your browser does not support Web Speech Recognition. Type or paste your spoken text
                in the transcript editor below.
              </span>
            </div>
          )}

          {speechError && (
            <div className="text-xs text-danger bg-red-500/10 border border-red-500/30 rounded-md p-3">
              {speechError}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="voice-transcript" className="text-xs font-medium text-text-secondary">
              Live Editable Transcription
            </label>
            <textarea
              id="voice-transcript"
              rows={5}
              value={interimText ? `${transcript} ${interimText}`.trim() : transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder="Spoken words appear here in real time. You can also edit text before translating..."
              className="w-full rounded-md border border-border bg-canvas px-3 py-2.5 text-sm text-text-primary resize-y"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleTranslate()}
              disabled={loading || !transcript.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-accent text-white text-xs font-medium hover:bg-accent-hover disabled:opacity-50"
            >
              {loading ? 'Translating...' : 'Translate to Sign Sequence'}
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setTranscript('');
                setResult(null);
              }}
              className="px-3 py-2 rounded-md border border-border text-xs text-text-secondary hover:text-text-primary"
            >
              Clear
            </button>
          </div>

          {apiError && (
            <div className="text-xs text-danger bg-red-500/10 border border-red-500/30 rounded-md p-3">
              {apiError}
            </div>
          )}
        </div>

        {/* Sign Playback */}
        <div className="lg:col-span-7 border border-border rounded-lg bg-surface p-5">
          <SignAssetPlayer steps={result?.steps ?? []} note={result?.note} />
        </div>
      </div>
    </div>
  );
}
