import { useCallback, useEffect, useState } from 'react';
import { useThemeSettings } from '../context/ThemeSettingsContext';

export function useSpeechSynthesis() {
  const { settings } = useThemeSettings();
  const isSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (!isSupported) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      setVoices(list);
    };
    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
    };
  }, [isSupported]);

  const speak = useCallback(
    (text: string, overrideLang?: string) => {
      if (!isSupported || !text.trim()) return false;
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = settings.speech_rate;
      utterance.volume = settings.speech_volume;

      if (settings.preferred_voice) {
        const chosen = voices.find((v) => v.name === settings.preferred_voice);
        if (chosen) utterance.voice = chosen;
      } else if (overrideLang) {
        const match = voices.find((v) => v.lang.toLowerCase().startsWith(overrideLang.toLowerCase()));
        if (match) utterance.voice = match;
      }

      utterance.onstart = () => {
        setSpeaking(true);
        setPaused(false);
      };
      utterance.onend = () => {
        setSpeaking(false);
        setPaused(false);
      };
      utterance.onerror = () => {
        setSpeaking(false);
        setPaused(false);
      };
      window.speechSynthesis.speak(utterance);
      return true;
    },
    [isSupported, settings.preferred_voice, settings.speech_rate, settings.speech_volume, voices],
  );

  const pause = useCallback(() => {
    if (!isSupported) return;
    window.speechSynthesis.pause();
    setPaused(true);
  }, [isSupported]);

  const resume = useCallback(() => {
    if (!isSupported) return;
    window.speechSynthesis.resume();
    setPaused(false);
  }, [isSupported]);

  const stop = useCallback(() => {
    if (!isSupported) return;
    window.speechSynthesis.cancel();
    setSpeaking(false);
    setPaused(false);
  }, [isSupported]);

  const hindiVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('hi'));
  const englishVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));

  return {
    isSupported,
    voices,
    englishVoices,
    hindiVoices,
    speaking,
    paused,
    speak,
    pause,
    resume,
    stop,
  };
}
