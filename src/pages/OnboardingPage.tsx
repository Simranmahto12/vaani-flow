import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Check, HardHat, Mic, Store, Truck, Volume2 } from 'lucide-react';
import { ALL_MODULES, ALL_TRADES, ROLE_META, SUPPORTED_LANGUAGES } from '../../shared/tradeConfig';
import type { ModuleId, SupportedLanguage, TradeType, UserRole } from '../../shared/types';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import { speakGuidance, startLiveSpeechRecognition } from '../voice/speechRecognition';

export const OnboardingPage: React.FC = () => {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [role, setRole] = useState<UserRole>(user?.role ?? 'shopkeeper');
  const [trade, setTrade] = useState<TradeType>(user?.trade ?? 'Kirana');
  const [language, setLanguage] = useState<SupportedLanguage>(user?.language ?? 'Hinglish');
  const [modules, setModules] = useState<ModuleId[]>(user?.modules ?? ROLE_META.shopkeeper.defaultModules);
  const [businessName, setBusinessName] = useState(user?.businessName ?? '');
  const [businessPhone, setBusinessPhone] = useState(user?.businessPhone ?? user?.phone ?? '');
  const [businessAddress, setBusinessAddress] = useState(user?.businessAddress ?? '');

  const [voiceNote, setVoiceNote] = useState('');
  const [voiceError, setVoiceError] = useState('');
  const [listening, setListening] = useState(false);
  const [saving, setSaving] = useState(false);

  const selectRole = (r: UserRole) => {
    setRole(r);
    setModules(ROLE_META[r].defaultModules);
    if (!ROLE_META[r].defaultTrades.includes(trade)) {
      setTrade(ROLE_META[r].defaultTrades[0]);
    }
  };

  const toggleModule = (id: ModuleId) => {
    setModules((prev) => (prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]));
  };

  const applyVoiceOnboardingInput = (spoken: string) => {
    setVoiceNote(spoken);
    const lower = spoken.toLowerCase();
    // Auto-detect role/trade/language from natural speech
    if (/\b(field|ac|electrician|plumber|carpenter|painter|mechanic|site)\b/.test(lower)) {
      selectRole('field_worker');
    } else if (/\b(wholesale|wholesaler|mandi|distributor|bulk)\b/.test(lower)) {
      selectRole('wholesaler');
    } else if (/\b(shop|dukaan|kirana|retail|medical|store)\b/.test(lower)) {
      selectRole('shopkeeper');
    }

    for (const t of ALL_TRADES) {
      if (lower.includes(t.toLowerCase())) {
        setTrade(t);
        break;
      }
    }
    for (const l of SUPPORTED_LANGUAGES) {
      if (lower.includes(l.id.toLowerCase())) {
        setLanguage(l.id);
        break;
      }
    }
  };

  const handleVoiceSetup = () => {
    setVoiceError('');
    setListening(true);
    startLiveSpeechRecognition(language, {
      onInterim: (t) => setVoiceNote(t),
      onFinal: (t) => {
        setListening(false);
        applyVoiceOnboardingInput(t);
      },
      onError: (msg) => {
        setListening(false);
        setVoiceError(msg);
      },
      onEnd: () => setListening(false),
    });
  };

  const handleFinish = async () => {
    setSaving(true);
    try {
      const { user: updated } = await api.updateProfile({
        role,
        trade,
        language,
        modules: modules.length > 0 ? modules : ROLE_META[role].defaultModules,
        businessName: businessName || `${user?.name ?? 'My'}'s ${trade}`,
        businessPhone,
        businessAddress,
        onboardingCompleted: true,
      });
      setUser(updated);
      navigate('/dashboard');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFFBF5] px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-3xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-orange-600">
              Voice-Guided Setup • Step {step} of 3
            </p>
            <h1 className="text-2xl font-extrabold text-[#171C34] sm:text-3xl">
              Let's Customise Your Vaani Flow Workspace
            </h1>
          </div>

          <button
            type="button"
            onClick={() =>
              speakGuidance(
                step === 1
                  ? 'Namaste! Tell us if you are a Shopkeeper, Wholesaler, or Field Worker and your trade.'
                  : step === 2
                    ? 'Choose your preferred language and the modules you need.'
                    : 'Enter your business name and address for clean invoices.',
                language,
              )
            }
            className="inline-flex items-center gap-2 rounded-xl border border-orange-200 bg-white px-3.5 py-2 text-xs font-bold text-orange-700 hover:bg-orange-50"
          >
            <Volume2 className="h-4 w-4" /> Hear Guide
          </button>
        </div>

        {/* Voice Quick-Fill Bar */}
        <div className="mb-6 rounded-2xl border border-orange-200 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleVoiceSetup}
                className={`flex h-11 w-11 items-center justify-center rounded-full text-white transition ${
                  listening ? 'bg-emerald-600 mic-pulse' : 'bg-orange-600 hover:bg-orange-700'
                }`}
              >
                <Mic className="h-5 w-5" />
              </button>
              <div>
                <p className="text-sm font-bold text-[#171C34]">
                  {listening ? 'Listening... speak your role & trade' : 'Speak to Auto-Select (or tap options below)'}
                </p>
                <p className="text-xs text-[#646D8A]">
                  Example: "I am a Kirana shopkeeper speaking Hinglish" or "AC Mechanic field worker"
                </p>
              </div>
            </div>
          </div>
          {voiceNote && (
            <p className="mt-2 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800">
              Heard: "{voiceNote}"
            </p>
          )}
          {voiceError && (
            <p className="mt-2 rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800">{voiceError}</p>
          )}
        </div>

        <div className="rounded-3xl border border-[#EDE6DC] bg-white p-6 shadow-card sm:p-8">
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-base font-extrabold text-[#171C34]">1. What is your Role?</h2>
                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  {[
                    { id: 'shopkeeper' as const, icon: Store },
                    { id: 'wholesaler' as const, icon: Truck },
                    { id: 'field_worker' as const, icon: HardHat },
                  ].map(({ id, icon: Icon }) => {
                    const active = role === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => selectRole(id)}
                        className={`rounded-2xl border p-4 text-left transition ${
                          active
                            ? 'border-orange-600 bg-orange-50/70 ring-2 ring-orange-200'
                            : 'border-[#EDE6DC] hover:border-orange-300'
                        }`}
                      >
                        <Icon className={`h-6 w-6 ${active ? 'text-orange-600' : 'text-[#646D8A]'}`} />
                        <p className="mt-2.5 text-sm font-extrabold text-[#171C34]">{ROLE_META[id].label}</p>
                        <p className="mt-1 text-xs text-[#646D8A]">{ROLE_META[id].subtitle}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <h2 className="text-base font-extrabold text-[#171C34]">2. Select Your Trade</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {ALL_TRADES.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTrade(t)}
                      className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                        trade === t
                          ? 'border-orange-600 bg-orange-600 text-white'
                          : 'border-[#EDE6DC] bg-[#FFFBF5] text-[#31395E] hover:border-orange-300'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-orange-700"
                >
                  Next: Language & Modules <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-base font-extrabold text-[#171C34]">3. Preferred Voice Language</h2>
                <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {SUPPORTED_LANGUAGES.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => setLanguage(l.id)}
                      className={`rounded-xl border p-3 text-left transition ${
                        language === l.id
                          ? 'border-orange-600 bg-orange-50 ring-2 ring-orange-200'
                          : 'border-[#EDE6DC] hover:border-orange-300'
                      }`}
                    >
                      <p className="text-xs font-extrabold text-[#171C34]">{l.id}</p>
                      <p className="mt-0.5 text-[11px] text-[#646D8A]">{l.nativeLabel}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h2 className="text-base font-extrabold text-[#171C34]">4. Enable Required Modules</h2>
                <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  {ALL_MODULES.map((m) => {
                    const enabled = modules.includes(m.id);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => toggleModule(m.id)}
                        className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                          enabled ? 'border-emerald-500 bg-emerald-50/50' : 'border-[#EDE6DC] opacity-75'
                        }`}
                      >
                        <div
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md ${
                            enabled ? 'bg-emerald-600 text-white' : 'border border-slate-300 bg-white'
                          }`}
                        >
                          {enabled && <Check className="h-3.5 w-3.5" />}
                        </div>
                        <div>
                          <p className="text-xs font-extrabold text-[#171C34]">{m.label}</p>
                          <p className="text-[11px] text-[#646D8A]">{m.description}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-between">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="rounded-xl border border-[#EDE6DC] px-4 py-2.5 text-sm font-bold text-[#31395E]"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-orange-700"
                >
                  Next: Business Details <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <h2 className="text-base font-extrabold text-[#171C34]">
                5. Business Details (Used on Bills & English PDF Invoices)
              </h2>
              <div>
                <label className="text-xs font-bold text-[#31395E]">Business / Shop / Service Name</label>
                <input
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder={`e.g. Sharma ${trade} Services`}
                  className="mt-1 w-full rounded-xl border border-[#E6DDD0] bg-[#FFFBF5] px-4 py-2.5 text-sm focus:border-orange-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-[#31395E]">Contact Phone</label>
                <input
                  type="text"
                  value={businessPhone}
                  onChange={(e) => setBusinessPhone(e.target.value)}
                  placeholder="+91 98XXXXXXXX"
                  className="mt-1 w-full rounded-xl border border-[#E6DDD0] bg-[#FFFBF5] px-4 py-2.5 text-sm focus:border-orange-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-[#31395E]">Business Address</label>
                <textarea
                  rows={2}
                  value={businessAddress}
                  onChange={(e) => setBusinessAddress(e.target.value)}
                  placeholder="Shop / Gala / City, Pincode"
                  className="mt-1 w-full rounded-xl border border-[#E6DDD0] bg-[#FFFBF5] px-4 py-2.5 text-sm focus:border-orange-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="rounded-xl border border-[#EDE6DC] px-4 py-2.5 text-sm font-bold text-[#31395E]"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleFinish}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-emerald-700"
                >
                  {saving ? 'Customising Workspace...' : 'Launch My Dashboard'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
