import React from 'react';
import { Mic, MicOff } from 'lucide-react';
import { useSpeechInput } from '../voice/useSpeechInput';

interface VoiceInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  onVoiceValue: (val: string) => void;
  leftIcon?: React.ReactNode;
}

export function VoiceInput({
  onVoiceValue,
  leftIcon,
  className = '',
  ...props
}: VoiceInputProps) {
  const { listening, error, startListening, stopListening } = useSpeechInput();

  return (
    <div>
      <div className="relative flex items-center">
        {leftIcon && <div className="pointer-events-none absolute left-3 text-slate-400">{leftIcon}</div>}
        <input
          {...props}
          className={`w-full rounded-xl border border-slate-300 py-2.5 pr-10 text-sm focus:border-blue-500 focus:outline-none ${
            leftIcon ? 'pl-9' : 'pl-3.5'
          } ${className}`}
        />
        <button
          type="button"
          title={listening ? 'Stop listening' : 'Speak to fill'}
          onClick={() => (listening ? stopListening() : startListening((t) => onVoiceValue(t)))}
          className={`absolute right-2 rounded-lg p-1.5 transition ${
            listening
              ? 'voice-pulse bg-red-600 text-white'
              : 'text-slate-400 hover:bg-blue-50 hover:text-blue-600'
          }`}
        >
          {listening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
        </button>
      </div>
      {error && <p className="mt-1 text-[11px] text-amber-700">{error}</p>}
    </div>
  );
}

interface VoiceTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  onVoiceValue: (val: string) => void;
}

export function VoiceTextarea({
  onVoiceValue,
  className = '',
  ...props
}: VoiceTextareaProps) {
  const { listening, error, startListening, stopListening } = useSpeechInput();

  return (
    <div>
      <div className="relative">
        <textarea
          {...props}
          className={`w-full rounded-xl border border-slate-300 px-3.5 py-2.5 pr-10 text-sm focus:border-blue-500 focus:outline-none ${className}`}
        />
        <button
          type="button"
          title={listening ? 'Stop listening' : 'Speak to fill'}
          onClick={() => (listening ? stopListening() : startListening((t) => onVoiceValue(t)))}
          className={`absolute right-2 top-2 rounded-lg p-1.5 transition ${
            listening
              ? 'voice-pulse bg-red-600 text-white'
              : 'text-slate-400 hover:bg-blue-50 hover:text-blue-600'
          }`}
        >
          {listening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
        </button>
      </div>
      {error && <p className="mt-1 text-[11px] text-amber-700">{error}</p>}
    </div>
  );
}
