import { SUPPORTED_LANGUAGES } from '../../shared/tradeConfig';
import type { SupportedLanguage } from '../../shared/types';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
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
  message?: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechCtor = new () => BrowserSpeechRecognition;

function getSpeechConstructor(): SpeechCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechCtor;
    webkitSpeechRecognition?: SpeechCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechConstructor() !== null;
}

export function getBcp47ForLanguage(lang: SupportedLanguage): string {
  return SUPPORTED_LANGUAGES.find((l) => l.id === lang)?.bcp47 ?? 'hi-IN';
}

export interface LiveMicCallbacks {
  onStart?: () => void;
  onInterim?: (transcript: string) => void;
  onFinal: (transcript: string) => void;
  onError: (message: string) => void;
  onEnd?: () => void;
}

export function startLiveSpeechRecognition(
  language: SupportedLanguage,
  callbacks: LiveMicCallbacks,
): { stop: () => void } | null {
  const Ctor = getSpeechConstructor();
  if (!Ctor) {
    callbacks.onError(
      'Live microphone speech recognition is not supported in this browser. Use manual text input or try a Demo Sample below.',
    );
    return null;
  }

  const recognition = new Ctor();
  recognition.lang = getBcp47ForLanguage(language);
  recognition.interimResults = true;
  recognition.continuous = false;
  recognition.maxAlternatives = 1;

  let finalTranscript = '';
  let emittedFinal = false;

  recognition.onstart = () => {
    callbacks.onStart?.();
  };

  recognition.onresult = (event) => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const res = event.results[i];
      const text = res[0]?.transcript ?? '';
      if (res.isFinal) {
        finalTranscript += `${text} `;
      } else {
        interim += text;
      }
    }
    const combined = `${finalTranscript}${interim}`.trim();
    if (interim && callbacks.onInterim) {
      callbacks.onInterim(combined);
    }
    if (finalTranscript.trim() && !emittedFinal) {
      emittedFinal = true;
      callbacks.onFinal(finalTranscript.trim());
    }
  };

  recognition.onerror = (event) => {
    const code = event.error;
    if (code === 'not-allowed' || code === 'service-not-allowed') {
      callbacks.onError('Microphone permission was denied. Please allow mic access or type your command below.');
    } else if (code === 'no-speech') {
      callbacks.onError('No speech detected. Try speaking closer to your mic or type your command manually.');
    } else if (code === 'network') {
      callbacks.onError('Speech recognition network error. You can type your command manually below.');
    } else {
      callbacks.onError(`Voice recognition stopped (${code}). Use manual text input as fallback.`);
    }
  };

  recognition.onend = () => {
    if (!emittedFinal && finalTranscript.trim()) {
      emittedFinal = true;
      callbacks.onFinal(finalTranscript.trim());
    }
    callbacks.onEnd?.();
  };

  try {
    recognition.start();
  } catch (err) {
    callbacks.onError((err as Error).message || 'Unable to start microphone.');
    return null;
  }

  return {
    stop: () => {
      try {
        recognition.stop();
      } catch {
        // ignore
      }
    },
  };
}

export function speakGuidance(text: string, language: SupportedLanguage) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = getBcp47ForLanguage(language);
    utter.rate = 0.98;
    window.speechSynthesis.speak(utter);
  } catch {
    // ignore TTS errors
  }
}
