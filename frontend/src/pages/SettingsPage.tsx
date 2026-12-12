import { useState } from 'react';
import { Volume2 } from 'lucide-react';
import { useThemeSettings } from '../context/ThemeSettingsContext';
import { useSpeechSynthesis } from '../hooks/useSpeechSynthesis';
import type { FontSizeMode, ThemeMode } from '../types';

export function SettingsPage() {
  const { settings, updateSettings } = useThemeSettings();
  const speech = useSpeechSynthesis();
  const [savedNotice, setSavedNotice] = useState(false);

  const patch = async (next: Parameters<typeof updateSettings>[0]) => {
    await updateSettings(next);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1500);
  };

  return (
    <div className="max-w-3xl space-y-5">
      {savedNotice && (
        <div className="text-xs text-success bg-emerald-500/10 border border-emerald-500/30 rounded-md px-3.5 py-2">
          Preferences saved.
        </div>
      )}

      {/* Appearance & Accessibility */}
      <section className="border border-border rounded-lg bg-surface p-5 space-y-4">
        <h2 className="text-sm font-semibold text-text-primary">
          Appearance &amp; Accessibility (WCAG 2.2 AA)
        </h2>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="pref-theme" className="text-xs font-medium text-text-secondary">
              Theme
            </label>
            <select
              id="pref-theme"
              value={settings.theme}
              onChange={(e) => void patch({ theme: e.target.value as ThemeMode })}
              className="w-full border border-border rounded-md bg-canvas px-3 py-2 text-xs text-text-primary"
            >
              <option value="system">System Default</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pref-font-size" className="text-xs font-medium text-text-secondary">
              Font Size
            </label>
            <select
              id="pref-font-size"
              value={settings.font_size}
              onChange={(e) => void patch({ font_size: e.target.value as FontSizeMode })}
              className="w-full border border-border rounded-md bg-canvas px-3 py-2 text-xs text-text-primary"
            >
              <option value="small">Small (14px)</option>
              <option value="medium">Medium (16px)</option>
              <option value="large">Large (18px)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-5 pt-1 text-xs">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.high_contrast}
              onChange={(e) => void patch({ high_contrast: e.target.checked })}
            />
            <span>High Contrast Mode</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.reduced_motion}
              onChange={(e) => void patch({ reduced_motion: e.target.checked })}
            />
            <span>Reduced Motion</span>
          </label>
        </div>
      </section>

      {/* Camera & Recognition */}
      <section className="border border-border rounded-lg bg-surface p-5 space-y-4">
        <h2 className="text-sm font-semibold text-text-primary">
          Camera &amp; Recognition Preferences
        </h2>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="pref-threshold" className="text-xs font-medium text-text-secondary">
              Confidence Threshold ({Math.round(settings.confidence_threshold * 100)}%)
            </label>
            <input
              id="pref-threshold"
              type="range"
              min={0.4}
              max={0.95}
              step={0.05}
              value={settings.confidence_threshold}
              onChange={(e) => void patch({ confidence_threshold: Number(e.target.value) })}
              className="w-full"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pref-cooldown" className="text-xs font-medium text-text-secondary">
              Recognition Cooldown ({settings.recognition_cooldown_ms} ms)
            </label>
            <input
              id="pref-cooldown"
              type="range"
              min={200}
              max={2500}
              step={100}
              value={settings.recognition_cooldown_ms}
              onChange={(e) => void patch({ recognition_cooldown_ms: Number(e.target.value) })}
              className="w-full"
            />
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={settings.mirror_camera}
            onChange={(e) => void patch({ mirror_camera: e.target.checked })}
          />
          <span>Mirror Webcam Preview Horizontally</span>
        </label>
      </section>

      {/* Speech Synthesis */}
      <section className="border border-border rounded-lg bg-surface p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-text-primary">Speech Synthesis Settings</h2>
          <button
            type="button"
            onClick={() => speech.speak('SignBridge AI speech synthesis is active.')}
            disabled={!speech.isSupported}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border text-xs font-medium hover:bg-surface-subtle disabled:opacity-40"
          >
            <Volume2 className="w-3.5 h-3.5" />
            Test Voice
          </button>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="pref-voice" className="text-xs font-medium text-text-secondary">
            Preferred Browser Voice ({speech.englishVoices.length} English, {speech.hindiVoices.length} Hindi detected)
          </label>
          <select
            id="pref-voice"
            value={settings.preferred_voice}
            onChange={(e) => void patch({ preferred_voice: e.target.value })}
            className="w-full border border-border rounded-md bg-canvas px-3 py-2 text-xs text-text-primary"
          >
            <option value="">Browser Default</option>
            {speech.voices.map((v) => (
              <option key={v.name} value={v.name}>
                {v.name} ({v.lang})
              </option>
            ))}
          </select>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="pref-rate" className="text-xs font-medium text-text-secondary">
              Speech Rate ({settings.speech_rate.toFixed(1)}x)
            </label>
            <input
              id="pref-rate"
              type="range"
              min={0.5}
              max={1.8}
              step={0.1}
              value={settings.speech_rate}
              onChange={(e) => void patch({ speech_rate: Number(e.target.value) })}
              className="w-full"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pref-volume" className="text-xs font-medium text-text-secondary">
              Volume ({Math.round(settings.speech_volume * 100)}%)
            </label>
            <input
              id="pref-volume"
              type="range"
              min={0}
              max={1}
              step={0.1}
              value={settings.speech_volume}
              onChange={(e) => void patch({ speech_volume: Number(e.target.value) })}
              className="w-full"
            />
          </div>
        </div>
      </section>

      {/* Privacy */}
      <section className="border border-border rounded-lg bg-surface p-5 space-y-3">
        <h2 className="text-sm font-semibold text-text-primary">Privacy &amp; History</h2>
        <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={settings.save_history}
            onChange={(e) => void patch({ save_history: e.target.checked })}
          />
          <span>Automatically save Text-to-Sign and Voice-to-Sign translations to History</span>
        </label>
        <p className="text-[11px] text-text-secondary">
          Raw webcam video and microphone audio are never stored on the server by default.
        </p>
      </section>
    </div>
  );
}
