import { useCallback, useEffect, useRef, useState } from 'react';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstanceLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionInstanceLike) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as Record<string, unknown>;
  return (w.SpeechRecognition || w.webkitSpeechRecognition || null) as
    | (new () => SpeechRecognitionInstanceLike)
    | null;
}

export function useSpeechRecognition(initialLang: 'en-IN' | 'hi-IN' = 'en-IN') {
  const Ctor = getSpeechRecognitionCtor();
  const isSupported = Ctor !== null;

  const [listening, setListening] = useState(false);
  const [lang, setLang] = useState<'en-IN' | 'hi-IN'>(initialLang);
  const [transcript, setTranscript] = useState('');
  const [interimText, setInterimText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);

  const stop = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore already stopped
      }
      recognitionRef.current = null;
    }
    setListening(false);
    setInterimText('');
  }, []);

  useEffect(() => {
    return () => {
      stop();
    };
  }, [stop]);

  const start = useCallback(() => {
    if (!Ctor) {
      setError('Speech recognition is not supported in this browser. Use the text input below.');
      return;
    }
    setError(null);
    const rec = new Ctor();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = lang;

    rec.onresult = (event: SpeechRecognitionEventLike) => {
      let finals = '';
      let interims = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const res = event.results[i];
        const txt = res[0]?.transcript ?? '';
        if (res.isFinal) {
          finals += `${txt} `;
        } else {
          interims += txt;
        }
      }
      if (finals.trim()) {
        setTranscript((prev) => `${prev} ${finals}`.trim());
      }
      setInterimText(interims);
    };

    rec.onerror = (event: SpeechRecognitionErrorEventLike) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setError('Microphone permission was denied. Allow microphone access in browser settings.');
      } else if (event.error === 'no-speech') {
        setError('No speech detected. Please speak clearly near your microphone.');
      } else {
        setError(`Speech recognition error: ${event.error}`);
      }
      setListening(false);
    };

    rec.onend = () => {
      setListening(false);
      setInterimText('');
    };

    try {
      rec.start();
      recognitionRef.current = rec;
      setListening(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start speech recognition.');
      setListening(false);
    }
  }, [Ctor, lang]);

  return {
    isSupported,
    listening,
    lang,
    setLang,
    transcript,
    setTranscript,
    interimText,
    error,
    start,
    stop,
  };
}
