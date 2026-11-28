import { useEffect, useRef, useState } from 'react';
import type { SupportedLanguage } from '../../shared/types';
import { useAuth } from '../context/AuthContext';

const LOCALE_MAP: Record<SupportedLanguage, string> = {
  Hinglish: 'en-IN',
  Hindi: 'hi-IN',
  English: 'en-IN',
  Marathi: 'mr-IN',
  Tamil: 'ta-IN',
  Telugu: 'te-IN',
  Bengali: 'bn-IN',
  Gujarati: 'gu-IN',
  Punjabi: 'pa-IN',
  Kannada: 'kn-IN',
};

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function useSpeechInput(overrideLanguage?: SupportedLanguage) {
  const { voiceLang, requestMicAccess } = useAuth();
  const language = overrideLanguage ?? voiceLang;
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<SpeechRecognitionInstance | null>(null);

  const SpeechRecognitionCtor =
    typeof window !== 'undefined'
      ? ((window as unknown as Record<string, unknown>).SpeechRecognition ||
          (window as unknown as Record<string, unknown>).webkitSpeechRecognition)
      : null;

  const supported = Boolean(SpeechRecognitionCtor);

  useEffect(() => {
    return () => {
      try {
        recRef.current?.stop();
      } catch {
        // ignore cleanup error
      }
    };
  }, []);

  async function startListening(onTranscript: (text: string) => void) {
    setError(null);
    if (!SpeechRecognitionCtor) {
      setError('Live mic requires Chrome or Edge. You can type or use sample chips.');
      return;
    }

    const ok = await requestMicAccess();
    if (!ok) {
      setError('Microphone permission denied. Please allow mic access in browser settings.');
      return;
    }

    try {
      const rec = new (SpeechRecognitionCtor as new () => SpeechRecognitionInstance)();
      rec.lang = LOCALE_MAP[language] || 'hi-IN';
      rec.interimResults = true;
      rec.continuous = false;

      rec.onresult = (event) => {
        let combined = '';
        for (let i = 0; i < event.results.length; i += 1) {
          combined += event.results[i][0].transcript;
        }
        onTranscript(combined);
      };
      rec.onerror = (e) => {
        setError(`Mic error: ${e.error}`);
        setListening(false);
      };
      rec.onend = () => {
        setListening(false);
      };

      recRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setError('Could not start microphone.');
      setListening(false);
    }
  }

  function stopListening() {
    try {
      recRef.current?.stop();
    } finally {
      setListening(false);
    }
  }

  function speakText(text: string) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = LOCALE_MAP[language] || 'en-IN';
    utterance.rate = 1;
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }

  function stopSpeaking() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    setSpeaking(false);
  }

  return {
    supported,
    listening,
    speaking,
    error,
    startListening,
    stopListening,
    speakText,
    stopSpeaking,
  };
}
