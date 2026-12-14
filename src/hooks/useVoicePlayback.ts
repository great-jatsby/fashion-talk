import { useCallback, useEffect, useRef, useState } from 'react';
import { Locale } from '../types/fashion';

/**
 * Lightweight browser Web Speech Synthesis playback hook.
 * Powers:
 * 1) Playable creator voice-note bubbles in the Immersive Runway Feed
 * 2) Optional spoken Fashion Director replies in Voice Studio
 */
export function useVoicePlayback() {
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const activeIdRef = useRef<string | null>(null);

  const stop = useCallback(() => {
    if (!supported) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
    activeIdRef.current = null;
    setSpeakingId(null);
  }, [supported]);

  const speak = useCallback(
    (id: string, text: string, locale: Locale) => {
      if (!supported || !text.trim()) return;
      if (activeIdRef.current === id) {
        stop();
        return;
      }
      stop();

      try {
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = locale === 'zh' ? 'zh-CN' : locale === 'es' ? 'es-ES' : 'en-US';
        utterance.rate = locale === 'zh' ? 1.02 : locale === 'es' ? 0.98 : 0.98;
        utterance.pitch = 1.0;

        utterance.onstart = () => {
          activeIdRef.current = id;
          setSpeakingId(id);
        };
        utterance.onend = () => {
          if (activeIdRef.current === id) {
            activeIdRef.current = null;
            setSpeakingId(null);
          }
        };
        utterance.onerror = () => {
          if (activeIdRef.current === id) {
            activeIdRef.current = null;
            setSpeakingId(null);
          }
        };

        activeIdRef.current = id;
        setSpeakingId(id);
        window.speechSynthesis.speak(utterance);
      } catch {
        activeIdRef.current = null;
        setSpeakingId(null);
      }
    },
    [stop, supported],
  );

  useEffect(() => {
    return () => {
      if (supported) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, [supported]);

  return {
    supported,
    speakingId,
    speak,
    stop,
  };
}
