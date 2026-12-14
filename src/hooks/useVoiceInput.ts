import { useCallback, useEffect, useRef, useState } from 'react';
import { Locale } from '../types/fashion';

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [altIndex: number]: { transcript: string };
    };
  };
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export interface UseVoiceInputOptions {
  locale: Locale;
  onTranscriptUpdate: (text: string) => void;
  onFinalStop?: (finalText: string) => void;
}

export function useVoiceInput({
  locale,
  onTranscriptUpdate,
  onFinalStop,
}: UseVoiceInputOptions) {
  const [isSupported] = useState<boolean>(() => Boolean(getSpeechRecognitionCtor()));
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [audioLevels, setAudioLevels] = useState<number[]>([0.2, 0.35, 0.25, 0.45, 0.3, 0.4, 0.22]);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const transcriptRef = useRef('');
  const animTimerRef = useRef<number | null>(null);

  const stopMeter = useCallback(() => {
    if (animTimerRef.current !== null) {
      window.clearInterval(animTimerRef.current);
      animTimerRef.current = null;
    }
    setAudioLevels([0.18, 0.28, 0.22, 0.32, 0.24, 0.26, 0.18]);
  }, []);

  const startMeter = useCallback(() => {
    stopMeter();
    animTimerRef.current = window.setInterval(() => {
      setAudioLevels(
        Array.from({ length: 7 }, (_, i) => {
          const centerWeight = 1 - Math.abs(i - 3) * 0.16;
          return Math.min(1, Math.max(0.18, (0.25 + Math.random() * 0.75) * centerWeight));
        }),
      );
    }, 110);
  }, [stopMeter]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    setIsListening(false);
    stopMeter();
  }, [stopMeter]);

  const startListening = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setError(
        locale === 'zh'
          ? '当前浏览器不支持 Web Speech API，请直接使用下方文字输入框或换用 Chrome / Safari。'
          : locale === 'es'
            ? 'El dictado Web Speech no está disponible en este navegador. Escribe abajo o usa Chrome / Safari.'
            : 'Web Speech API is unavailable in this browser. Please type below or use Chrome / Safari.',
      );
      return;
    }

    setError(null);
    transcriptRef.current = '';
    setInterimText('');

    const recognition = new Ctor();
    recognition.lang = locale === 'zh' ? 'zh-CN' : locale === 'es' ? 'es-ES' : 'en-US';
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onstart = () => {
      setIsListening(true);
      startMeter();
    };

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      let finalChunk = '';
      let interimChunk = '';
      for (let i = 0; i < event.results.length; i++) {
        const res = event.results[i];
        const txt = res[0]?.transcript || '';
        if (res.isFinal) {
          finalChunk += txt;
        } else {
          interimChunk += txt;
        }
      }
      const combined = (finalChunk + interimChunk).trim();
      transcriptRef.current = combined;
      setInterimText(interimChunk);
      if (combined) {
        onTranscriptUpdate(combined);
      }
    };

    recognition.onerror = (event: { error: string }) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setError(
          locale === 'zh'
            ? '未获得麦克风权限。请在浏览器地址栏允许麦克风访问，或直接文字输入。'
            : locale === 'es'
              ? 'Permiso de micrófono denegado. Actívalo en el navegador o escribe directamente.'
              : 'Microphone permission denied. Enable mic access in your browser or type below.',
        );
      } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
        setError(
          locale === 'zh'
            ? `语音识别暂时中断（${event.error}），你可以重试或直接输入文字。`
            : locale === 'es'
              ? `El dictado se pausó (${event.error}). Inténtalo de nuevo o escribe abajo.`
              : `Voice recognition paused (${event.error}). Try again or type below.`,
        );
      }
      setIsListening(false);
      stopMeter();
    };

    recognition.onend = () => {
      setIsListening(false);
      setInterimText('');
      stopMeter();
      if (transcriptRef.current.trim() && onFinalStop) {
        onFinalStop(transcriptRef.current.trim());
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setIsListening(false);
      stopMeter();
    }
  }, [locale, onFinalStop, onTranscriptUpdate, startMeter, stopMeter]);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  useEffect(() => {
    return () => {
      stopMeter();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }
    };
  }, [stopMeter]);

  return {
    isSupported,
    isListening,
    interimText,
    audioLevels,
    error,
    startListening,
    stopListening,
    toggleListening,
  };
}
