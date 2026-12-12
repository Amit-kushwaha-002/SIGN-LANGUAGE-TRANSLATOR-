import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../services/api';
import type { UserSettings } from '../types';

const LOCAL_STORAGE_KEY = 'signbridge_settings_v1';

export const DEFAULT_SETTINGS: UserSettings = {
  theme: 'system',
  font_size: 'medium',
  high_contrast: false,
  reduced_motion: false,
  confidence_threshold: 0.7,
  recognition_cooldown_ms: 900,
  mirror_camera: true,
  preferred_voice: '',
  speech_rate: 1.0,
  speech_volume: 1.0,
  save_history: true,
};

interface ThemeSettingsContextValue {
  settings: UserSettings;
  resolvedTheme: 'light' | 'dark';
  updateSettings: (patch: Partial<UserSettings>, syncRemote?: boolean) => Promise<void>;
  cycleTheme: () => void;
  loadServerSettings: () => Promise<void>;
}

const ThemeSettingsContext = createContext<ThemeSettingsContextValue | null>(null);

function getInitialSettings(): UserSettings {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    }
  } catch {
    // Ignore localStorage failures
  }
  return DEFAULT_SETTINGS;
}

export function ThemeSettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<UserSettings>(getInitialSettings);
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false,
  );

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const resolvedTheme: 'light' | 'dark' =
    settings.theme === 'system' ? (systemPrefersDark ? 'dark' : 'light') : settings.theme;

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', resolvedTheme === 'dark');
    root.classList.toggle('high-contrast', settings.high_contrast);
    root.classList.toggle('reduced-motion', settings.reduced_motion);
    root.classList.remove('font-small', 'font-medium', 'font-large');
    root.classList.add(`font-${settings.font_size}`);

    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota issues
    }
  }, [resolvedTheme, settings]);

  const loadServerSettings = useCallback(async () => {
    try {
      const server = await api.getSettings();
      setSettings((prev) => ({ ...prev, ...server }));
    } catch {
      // Keep local settings when offline
    }
  }, []);

  const updateSettings = useCallback(
    async (patch: Partial<UserSettings>, syncRemote = true) => {
      const next = { ...settings, ...patch };
      setSettings(next);
      if (syncRemote) {
        try {
          await api.updateSettings(next);
        } catch {
          // Local persistence still applied
        }
      }
    },
    [settings],
  );

  const cycleTheme = useCallback(() => {
    const nextTheme = resolvedTheme === 'dark' ? 'light' : 'dark';
    void updateSettings({ theme: nextTheme });
  }, [resolvedTheme, updateSettings]);

  return (
    <ThemeSettingsContext.Provider
      value={{ settings, resolvedTheme, updateSettings, cycleTheme, loadServerSettings }}
    >
      {children}
    </ThemeSettingsContext.Provider>
  );
}

export function useThemeSettings() {
  const ctx = useContext(ThemeSettingsContext);
  if (!ctx) {
    throw new Error('useThemeSettings must be used inside ThemeSettingsProvider');
  }
  return ctx;
}
