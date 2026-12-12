import { useState } from 'react';
import { ArrowRight, Trash2 } from 'lucide-react';
import { SignAssetPlayer } from '../components/SignAssetPlayer';
import { useThemeSettings } from '../context/ThemeSettingsContext';
import { api } from '../services/api';
import type { TextToSignResponse } from '../types';

const COMMON_PHRASES = [
  'Hello',
  'Thank you',
  'Good Morning',
  'How are you?',
  'Please help',
  'Water',
  'Yes',
  'No',
];

export function TextToSignPage() {
  const { settings } = useThemeSettings();
  const [text, setText] = useState('');
  const [result, setResult] = useState<TextToSignResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleTranslate = async (overrideText?: string) => {
    const query = (overrideText ?? text).trim();
    if (!query) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.translateText({
        text: query,
        allow_fingerspelling_fallback: true,
        save_history: settings.save_history,
        mode: 'text_to_sign',
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to translate text.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid lg:grid-cols-12 gap-5">
      {/* Input Column */}
      <div className="lg:col-span-5 space-y-4">
        <div className="border border-border rounded-lg bg-surface p-5 space-y-4">
          <div className="flex items-center justify-between">
            <label htmlFor="text-to-sign-input" className="text-sm font-semibold text-text-primary">
              Enter Text to Translate
            </label>
            <span className="text-xs font-mono text-text-secondary">{text.length} / 1000</span>
          </div>

          <textarea
            id="text-to-sign-input"
            rows={5}
            maxLength={1000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Type a word or phrase such as Hello, Thank you, Good Morning, or Help..."
            className="w-full rounded-md border border-border bg-canvas px-3 py-2.5 text-sm text-text-primary resize-y"
          />

          <div className="space-y-2">
            <div className="text-xs font-medium text-text-secondary">Common Phrase Shortcuts</div>
            <div className="flex flex-wrap gap-1.5">
              {COMMON_PHRASES.map((phrase) => (
                <button
                  key={phrase}
                  type="button"
                  onClick={() => {
                    setText(phrase);
                    void handleTranslate(phrase);
                  }}
                  className="px-2.5 py-1 rounded-md border border-border bg-canvas text-xs text-text-primary hover:bg-surface-subtle"
                >
                  {phrase}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => void handleTranslate()}
              disabled={loading || !text.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-accent text-white text-sm font-medium hover:bg-accent-hover disabled:opacity-50"
            >
              {loading ? 'Translating...' : 'Translate to Signs'}
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setText('');
                setResult(null);
                setError(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-border text-sm text-text-secondary hover:text-text-primary hover:bg-surface-subtle"
            >
              <Trash2 className="w-4 h-4" />
              Clear
            </button>
          </div>

          {error && (
            <div className="text-xs text-danger bg-red-500/10 border border-red-500/30 rounded-md p-3">
              {error}
            </div>
          )}
        </div>
      </div>

      {/* Output Player Column */}
      <div className="lg:col-span-7 border border-border rounded-lg bg-surface p-5">
        <SignAssetPlayer steps={result?.steps ?? []} note={result?.note} />
      </div>
    </div>
  );
}
