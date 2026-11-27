import { Mic, CheckCircle2, Languages, Volume2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { SUPPORTED_LANGUAGES } from '../../shared/tradeConfig';
import { UI_LANGUAGES, UI_TEXT, type UiLang } from '../i18n/translations';
import type { SupportedLanguage } from '../../shared/types';

export default function MicControlsBar() {
  const { micStatus, requestMicAccess, voiceLang, setVoiceLang, uiLang, setUiLang } = useAuth();
  const t = UI_TEXT[uiLang];

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => requestMicAccess()}
        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
          micStatus === 'granted'
            ? 'bg-emerald-50 text-emerald-700'
            : micStatus === 'denied'
              ? 'bg-red-50 text-red-700 hover:bg-red-100'
              : 'bg-blue-50 text-blue-700 hover:bg-blue-100'
        }`}
      >
        {micStatus === 'granted' ? (
          <>
            <CheckCircle2 className="h-3.5 w-3.5" /> {t.micEnabled}
          </>
        ) : (
          <>
            <Mic className="h-3.5 w-3.5" /> {t.enableMic}
          </>
        )}
      </button>

      {/* Website UI Language Dropdown (9 languages) */}
      <div
        title="Website Language"
        className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700"
      >
        <Languages className="h-3 w-3 text-slate-600" />
        <select
          value={uiLang}
          onChange={(e) => setUiLang(e.target.value as UiLang)}
          className="bg-transparent text-xs font-semibold text-slate-700 focus:outline-none"
        >
          {UI_LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>
              {l.label}
            </option>
          ))}
        </select>
      </div>

      {/* Voice Assistant Regional Language */}
      <div
        title="Voice Assistant Language"
        className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700"
      >
        <Volume2 className="h-3 w-3 text-blue-600" />
        <select
          value={voiceLang}
          onChange={(e) => setVoiceLang(e.target.value as SupportedLanguage)}
          className="bg-transparent text-xs font-semibold text-slate-700 focus:outline-none"
        >
          {SUPPORTED_LANGUAGES.map((lang) => (
            <option key={lang} value={lang}>
              {lang}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
