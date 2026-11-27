import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Mic,
  MicOff,
  Plus,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  EditableVoiceDraft,
  FieldJob,
  InventoryItem,
  Site,
  UserProfile,
  VoiceInputSource,
  VoiceProcessResult,
} from '../../shared/types';
import { getTradeSuggestions, SUPPORTED_LANGUAGES } from '../../shared/tradeConfig';
import { api } from '../api/client';
import { isSpeechRecognitionSupported, startLiveSpeechRecognition } from '../voice/speechRecognition';

interface Props {
  user: UserProfile;
  inventory: InventoryItem[];
  sites: Site[];
  onDataUpdated: () => Promise<void> | void;
  onJobCreated?: (job: FieldJob) => void;
  externalTriggerCommand?: { text: string; source: VoiceInputSource } | null;
  onClearExternalTrigger?: () => void;
}

type VoiceUiState = 'idle' | 'recording' | 'processing' | 'confirmation' | 'error';

export const FloatingVoiceAssistant: React.FC<Props> = ({
  user,
  onDataUpdated,
  onJobCreated,
}) => {
  const [open, setOpen] = useState(false);
  const [uiState, setUiState] = useState<VoiceUiState>('idle');
  const [activeLang, setActiveLang] = useState(user.language);
  const [interimText, setInterimText] = useState('');
  const [manualText, setManualText] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState<VoiceProcessResult | null>(null);
  const [draft, setDraft] = useState<EditableVoiceDraft>({});
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState('');

  const micStopRef = useRef<{ stop: () => void } | null>(null);
  const suggestions = useMemo(() => getTradeSuggestions(user.role, user.trade), [user.role, user.trade]);
  const micSupported = useMemo(() => isSpeechRecognitionSupported(), []);

  const runPipeline = async (text: string, source: VoiceInputSource) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setUiState('processing');
    setErrorMsg('');
    try {
      const processed = await api.processVoice(trimmed, source);
      setResult(processed);
      setDraft(structuredClone(processed.draft));
      setUiState('confirmation');
    } catch (err) {
      setErrorMsg((err as Error).message);
      setUiState('error');
    }
  };

  const handleStartMic = () => {
    setOpen(true);
    setErrorMsg('');
    setInterimText('');
    setUiState('recording');
    const handle = startLiveSpeechRecognition(activeLang, {
      onInterim: (t) => setInterimText(t),
      onFinal: (finalText) => {
        micStopRef.current = null;
        runPipeline(finalText, 'live-mic');
      },
      onError: (msg) => {
        micStopRef.current = null;
        setErrorMsg(msg);
        setUiState('error');
      },
      onEnd: () => {
        micStopRef.current = null;
      },
    });
    if (handle) {
      micStopRef.current = handle;
    }
  };

  const handleStopMic = () => {
    micStopRef.current?.stop();
    micStopRef.current = null;
    if (interimText.trim()) {
      runPipeline(interimText, 'live-mic');
    } else {
      setUiState('idle');
    }
  };

  const handleConfirmSave = async () => {
    if (!result) return;
    setSaving(true);
    setErrorMsg('');
    try {
      if (result.intent === 'CREATE_BILL' && draft.bill) {
        await api.createBill({
          customerName: draft.bill.customerName,
          paymentMode: draft.bill.paymentMode,
          items: draft.bill.items,
          udhaarAmount: draft.bill.udhaarAmount,
          note: draft.bill.note,
          voiceRaw: result.rawText,
          sourceMode: result.source,
        });
      } else if (result.intent === 'KHATA_ENTRY' && draft.khata) {
        await api.createKhataEntry({
          customerName: draft.khata.customerName,
          entryType: draft.khata.entryType,
          amount: draft.khata.amount,
          paymentMode: draft.khata.paymentMode,
          note: draft.khata.note,
          voiceRaw: result.rawText,
          sourceMode: result.source,
        });
      } else if (result.intent === 'INVENTORY_ADD' && draft.inventory) {
        await api.upsertInventory({
          name: draft.inventory.itemName,
          stock: draft.inventory.quantity,
          unit: draft.inventory.unit,
          sellingPrice: draft.inventory.sellingPrice,
          costPrice: draft.inventory.costPrice,
          lowStockThreshold: draft.inventory.lowStockThreshold,
        });
      } else if (result.intent === 'SITE_MATERIAL' && draft.siteMaterial) {
        await api.createSiteMaterials({
          siteName: draft.siteMaterial.siteName,
          deliveryDate: draft.siteMaterial.deliveryDate,
          status: draft.siteMaterial.status,
          items: draft.siteMaterial.items,
          voiceRaw: result.rawText,
        });
      } else if (result.intent === 'FIELD_JOB_INVOICE' && draft.fieldJob) {
        const { job } = await api.createFieldJob({
          siteName: draft.fieldJob.siteName,
          customerName: draft.fieldJob.customerName,
          customerPhone: draft.fieldJob.customerPhone,
          siteAddress: draft.fieldJob.siteAddress,
          originalDescription: draft.fieldJob.originalDescription,
          englishDescription: draft.fieldJob.englishDescription,
          labourCharge: draft.fieldJob.labourCharge,
          materials: draft.fieldJob.materials,
          status: 'Completed',
        });
        onJobCreated?.(job);
      }
      await onDataUpdated();
      setSavedToast('Saved to your workspace!');
      setTimeout(() => setSavedToast(''), 3000);
      setUiState('idle');
      setResult(null);
      setManualText('');
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleCalcToBill = async () => {
    if (!draft.calculation) return;
    setSaving(true);
    try {
      await api.createBill({
        customerName: 'Walk-in Customer',
        paymentMode: 'cash',
        items: [
          {
            itemName: draft.calculation.suggestedItemName || 'Calculated Bill',
            quantity: 1,
            unit: 'pcs',
            rate: draft.calculation.result,
          },
        ],
        note: `From Voice Calc: ${draft.calculation.expression}`,
        voiceRaw: result?.rawText ?? '',
        sourceMode: result?.source ?? 'manual-text',
      });
      await onDataUpdated();
      setSavedToast('Added calculation to Bill!');
      setTimeout(() => setSavedToast(''), 3000);
      setUiState('idle');
      setResult(null);
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleCalcToKhata = async () => {
    if (!draft.calculation) return;
    const cust = window.prompt('Customer name for Khata entry:', 'Rameshwar');
    if (!cust) return;
    setSaving(true);
    try {
      await api.createKhataEntry({
        customerName: cust,
        entryType: 'udhaar',
        amount: draft.calculation.result,
        paymentMode: 'udhaar',
        note: `From Voice Calc: ${draft.calculation.expression}`,
        voiceRaw: result?.rawText ?? '',
        sourceMode: result?.source ?? 'manual-text',
      });
      await onDataUpdated();
      setSavedToast(`Saved ₹${draft.calculation.result} to ${cust}'s Khata!`);
      setTimeout(() => setSavedToast(''), 3000);
      setUiState('idle');
      setResult(null);
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {savedToast && (
        <div className="fixed bottom-24 right-6 z-50 flex items-center gap-2 rounded-2xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-lg no-print">
          <CheckCircle2 className="h-4 w-4" />
          {savedToast}
        </div>
      )}

      {/* Persistent Floating Mic FAB */}
      <div className="fixed bottom-6 right-6 z-40 flex items-center gap-3 no-print">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open Vaani Flow Voice Assistant"
          className={`group flex items-center gap-2.5 rounded-full px-5 py-3.5 text-sm font-extrabold text-white shadow-xl transition ${
            uiState === 'recording' ? 'bg-emerald-600 mic-pulse' : 'bg-orange-600 hover:bg-orange-700'
          }`}
        >
          <Mic className="h-5 w-5" />
          <span className="hidden sm:inline">Speak Command</span>
        </button>
      </div>

      {/* Voice Assistant Drawer / Modal */}
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4 no-print">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#EDE6DC] pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-100 text-orange-600">
                  <Mic className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-[#171C34]">Vaani Flow Voice Assistant</h2>
                  <p className="text-xs text-[#646D8A]">
                    {user.trade} ({user.role.replace('_', ' ')}) • Speak or type below
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={activeLang}
                  onChange={(e) => setActiveLang(e.target.value as typeof activeLang)}
                  className="rounded-lg border border-[#E6DDD0] bg-[#FFFBF5] px-2.5 py-1.5 text-xs font-bold text-[#171C34]"
                >
                  {SUPPORTED_LANGUAGES.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.id}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    micStopRef.current?.stop();
                    setOpen(false);
                    setUiState('idle');
                  }}
                  className="rounded-lg p-1.5 text-[#646D8A] hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Mic Controls + Manual Fallback */}
            <div className="mt-4 space-y-4">
              <div className="flex flex-col items-center rounded-2xl border border-[#EDE6DC] bg-[#FFFBF5] p-4 text-center">
                {uiState === 'recording' ? (
                  <>
                    <button
                      type="button"
                      onClick={handleStopMic}
                      className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-600 text-white mic-pulse"
                    >
                      <MicOff className="h-7 w-7" />
                    </button>
                    <p className="mt-2.5 text-sm font-extrabold text-emerald-700">
                      Recording (Live Microphone • {activeLang})
                    </p>
                    <p className="mt-1 text-xs text-[#475073]">
                      {interimText ? `"${interimText}"` : 'Listening... tap icon to finish'}
                    </p>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleStartMic}
                      className="flex h-16 w-16 items-center justify-center rounded-full bg-orange-600 text-white shadow-warm hover:bg-orange-700 transition"
                    >
                      <Mic className="h-7 w-7" />
                    </button>
                    <p className="mt-2.5 text-sm font-bold text-[#171C34]">
                      {micSupported ? `Tap Mic to Speak in ${activeLang}` : 'Browser Mic Unavailable — Use Manual Input'}
                    </p>
                    <p className="mt-0.5 text-xs text-[#646D8A]">
                      Every voice action shows an editable confirmation card before saving.
                    </p>
                  </>
                )}
              </div>

              {/* Manual Text Fallback */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runPipeline(manualText, 'manual-text');
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={manualText}
                  onChange={(e) => setManualText(e.target.value)}
                  placeholder="Or type command in Hindi / Hinglish / English / Regional..."
                  className="flex-1 rounded-xl border border-[#E6DDD0] bg-white px-4 py-2.5 text-sm focus:border-orange-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!manualText.trim() || uiState === 'processing'}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#171C34] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#232946] disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" /> Interpret
                </button>
              </form>

              {/* Processing State */}
              {uiState === 'processing' && (
                <div className="flex items-center justify-center gap-2 rounded-xl bg-orange-50 p-4 text-sm font-bold text-orange-700">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Translating speech & extracting structured business data...
                </div>
              )}

              {/* Error State */}
              {errorMsg && (
                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Confirmation Card */}
              {uiState === 'confirmation' && result && (
                <div className="space-y-4 rounded-2xl border-2 border-emerald-500/40 bg-emerald-50/30 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[#171C34] px-2.5 py-0.5 text-[11px] font-bold text-white">
                        Source: {result.source === 'live-mic' ? 'Live Microphone' : result.source === 'demo-sample' ? 'Demo Sample' : 'Manual Input'}
                      </span>
                      <span className="rounded-full bg-orange-100 px-2.5 py-0.5 text-[11px] font-bold text-orange-800">
                        {result.detectedLanguage} → English
                      </span>
                    </div>
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-800">
                      {result.intent.replace('_', ' ')}
                    </span>
                  </div>

                  <div className="rounded-xl bg-white p-3 text-xs space-y-1">
                    <p>
                      <span className="font-bold text-[#646D8A]">Recognized Command:</span>{' '}
                      <span className="font-semibold text-[#171C34]">"{result.rawText}"</span>
                    </p>
                    <p>
                      <span className="font-bold text-[#646D8A]">Interpreted English:</span>{' '}
                      <span className="text-[#31395E]">{result.translatedEnglish}</span>
                    </p>
                  </div>

                  {result.warnings.length > 0 && (
                    <div className="rounded-xl bg-amber-50 p-2.5 text-xs font-medium text-amber-800">
                      {result.warnings.join(' ')}
                    </div>
                  )}

                  {/* EDITABLE BILL DRAFT */}
                  {result.intent === 'CREATE_BILL' && draft.bill && (
                    <div className="space-y-3 rounded-xl bg-white p-3.5 border border-[#EDE6DC]">
                      <div className="grid gap-2.5 sm:grid-cols-3">
                        <div>
                          <label className="text-[11px] font-bold text-[#646D8A]">Customer Name</label>
                          <input
                            type="text"
                            value={draft.bill.customerName}
                            onChange={(e) =>
                              setDraft((d) => ({ ...d, bill: { ...d.bill!, customerName: e.target.value } }))
                            }
                            placeholder="Walk-in Customer"
                            className="mt-0.5 w-full rounded-lg border border-[#E6DDD0] px-2.5 py-1.5 text-xs font-semibold"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-bold text-[#646D8A]">Payment Mode</label>
                          <select
                            value={draft.bill.paymentMode}
                            onChange={(e) =>
                              setDraft((d) => ({
                                ...d,
                                bill: { ...d.bill!, paymentMode: e.target.value as 'cash' | 'upi' | 'udhaar' },
                              }))
                            }
                            className="mt-0.5 w-full rounded-lg border border-[#E6DDD0] px-2.5 py-1.5 text-xs font-semibold"
                          >
                            <option value="cash">Cash</option>
                            <option value="upi">UPI</option>
                            <option value="udhaar">Udhaar (Khata)</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-[11px] font-bold text-[#646D8A]">Udhaar Amount (₹)</label>
                          <input
                            type="number"
                            value={draft.bill.udhaarAmount}
                            onChange={(e) =>
                              setDraft((d) => ({
                                ...d,
                                bill: { ...d.bill!, udhaarAmount: Number(e.target.value) },
                              }))
                            }
                            className="mt-0.5 w-full rounded-lg border border-[#E6DDD0] px-2.5 py-1.5 text-xs font-semibold"
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#171C34]">Editable Items</span>
                          <button
                            type="button"
                            onClick={() =>
                              setDraft((d) => ({
                                ...d,
                                bill: {
                                  ...d.bill!,
                                  items: [
                                    ...d.bill!.items,
                                    {
                                      itemName: 'New Item',
                                      quantity: 1,
                                      unit: 'pcs',
                                      rate: 50,
                                      costRate: 40,
                                      lineTotal: 50,
                                      matchedFromCatalog: false,
                                    },
                                  ],
                                },
                              }))
                            }
                            className="inline-flex items-center gap-1 text-xs font-bold text-orange-600"
                          >
                            <Plus className="h-3.5 w-3.5" /> Add Item
                          </button>
                        </div>

                        {draft.bill.items.map((item, idx) => (
                          <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                            <input
                              className="col-span-5 rounded-lg border border-[#E6DDD0] px-2 py-1.5 text-xs"
                              value={item.itemName}
                              onChange={(e) => {
                                const items = [...draft.bill!.items];
                                items[idx] = { ...items[idx], itemName: e.target.value };
                                setDraft((d) => ({ ...d, bill: { ...d.bill!, items } }));
                              }}
                            />
                            <input
                              type="number"
                              step="any"
                              className="col-span-2 rounded-lg border border-[#E6DDD0] px-2 py-1.5 text-xs"
                              value={item.quantity}
                              onChange={(e) => {
                                const items = [...draft.bill!.items];
                                const q = Number(e.target.value);
                                items[idx] = {
                                  ...items[idx],
                                  quantity: q,
                                  lineTotal: Math.round(q * items[idx].rate * 100) / 100,
                                };
                                setDraft((d) => ({ ...d, bill: { ...d.bill!, items } }));
                              }}
                            />
                            <input
                              className="col-span-2 rounded-lg border border-[#E6DDD0] px-2 py-1.5 text-xs"
                              value={item.unit}
                              onChange={(e) => {
                                const items = [...draft.bill!.items];
                                items[idx] = { ...items[idx], unit: e.target.value };
                                setDraft((d) => ({ ...d, bill: { ...d.bill!, items } }));
                              }}
                            />
                            <input
                              type="number"
                              step="any"
                              className="col-span-2 rounded-lg border border-[#E6DDD0] px-2 py-1.5 text-xs"
                              value={item.rate}
                              onChange={(e) => {
                                const items = [...draft.bill!.items];
                                const r = Number(e.target.value);
                                items[idx] = {
                                  ...items[idx],
                                  rate: r,
                                  lineTotal: Math.round(items[idx].quantity * r * 100) / 100,
                                };
                                setDraft((d) => ({ ...d, bill: { ...d.bill!, items } }));
                              }}
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const items = draft.bill!.items.filter((_, i) => i !== idx);
                                setDraft((d) => ({ ...d, bill: { ...d.bill!, items } }));
                              }}
                              className="col-span-1 flex justify-center text-red-500 hover:text-red-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>

                      <div className="flex items-center justify-between border-t pt-2 text-sm font-extrabold">
                        <span>Computed Bill Total</span>
                        <span className="text-orange-600">
                          ₹{Math.round(draft.bill.items.reduce((s, i) => s + i.quantity * i.rate, 0) * 100) / 100}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* EDITABLE KHATA DRAFT */}
                  {result.intent === 'KHATA_ENTRY' && draft.khata && (
                    <div className="grid gap-2.5 rounded-xl bg-white p-3.5 border border-[#EDE6DC] sm:grid-cols-2">
                      <div>
                        <label className="text-[11px] font-bold text-[#646D8A]">Customer / Account</label>
                        <input
                          className="mt-0.5 w-full rounded-lg border border-[#E6DDD0] px-2.5 py-1.5 text-xs font-semibold"
                          value={draft.khata.customerName}
                          onChange={(e) =>
                            setDraft((d) => ({ ...d, khata: { ...d.khata!, customerName: e.target.value } }))
                          }
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-[#646D8A]">Entry Type</label>
                        <select
                          className="mt-0.5 w-full rounded-lg border border-[#E6DDD0] px-2.5 py-1.5 text-xs font-semibold"
                          value={draft.khata.entryType}
                          onChange={(e) =>
                            setDraft((d) => ({
                              ...d,
                              khata: { ...d.khata!, entryType: e.target.value as 'udhaar' | 'payment_received' | 'expense' },
                            }))
                          }
                        >
                          <option value="udhaar">Credit Given (Udhaar)</option>
                          <option value="payment_received">Payment Received</option>
                          <option value="expense">Business Expense</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-[#646D8A]">Amount (₹)</label>
                        <input
                          type="number"
                          className="mt-0.5 w-full rounded-lg border border-[#E6DDD0] px-2.5 py-1.5 text-xs font-semibold"
                          value={draft.khata.amount}
                          onChange={(e) =>
                            setDraft((d) => ({ ...d, khata: { ...d.khata!, amount: Number(e.target.value) } }))
                          }
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-[#646D8A]">Note</label>
                        <input
                          className="mt-0.5 w-full rounded-lg border border-[#E6DDD0] px-2.5 py-1.5 text-xs"
                          value={draft.khata.note}
                          onChange={(e) =>
                            setDraft((d) => ({ ...d, khata: { ...d.khata!, note: e.target.value } }))
                          }
                        />
                      </div>
                    </div>
                  )}

                  {/* CALCULATION DRAFT */}
                  {result.intent === 'CALCULATION' && draft.calculation && (
                    <div className="space-y-3 rounded-xl bg-white p-4 border border-[#EDE6DC]">
                      <p className="text-xs text-[#646D8A]">Expression: {draft.calculation.expression}</p>
                      <p className="text-3xl font-extrabold text-orange-600">₹{draft.calculation.result}</p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={handleCalcToBill}
                          className="rounded-xl bg-orange-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-orange-700"
                        >
                          Add to Bill
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={handleCalcToKhata}
                          className="rounded-xl bg-[#171C34] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#232946]"
                        >
                          Save to Khata
                        </button>
                      </div>
                    </div>
                  )}

                  {/* INVENTORY ADD / SEARCH */}
                  {(result.intent === 'INVENTORY_ADD' || result.intent === 'INVENTORY_SEARCH') && draft.inventory && (
                    <div className="space-y-2.5 rounded-xl bg-white p-3.5 border border-[#EDE6DC]">
                      {draft.inventory.action === 'search' ? (
                        <div>
                          <p className="text-xs font-bold text-[#171C34]">Matching Stock Items:</p>
                          {draft.inventory.matchedItems && draft.inventory.matchedItems.length > 0 ? (
                            <div className="mt-2 space-y-1.5">
                              {draft.inventory.matchedItems.map((it) => (
                                <div key={it.id} className="flex justify-between rounded-lg bg-[#FFFBF5] px-3 py-2 text-xs">
                                  <span className="font-bold">{it.name}</span>
                                  <span>
                                    {it.stock} {it.unit} • ₹{it.sellingPrice}/{it.unit}
                                  </span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="mt-1 text-xs text-[#646D8A]">No matching stock items found.</p>
                          )}
                        </div>
                      ) : (
                        <div className="grid gap-2 sm:grid-cols-4">
                          <div className="sm:col-span-2">
                            <label className="text-[11px] font-bold text-[#646D8A]">Item Name</label>
                            <input
                              className="mt-0.5 w-full rounded-lg border border-[#E6DDD0] px-2.5 py-1.5 text-xs"
                              value={draft.inventory.itemName}
                              onChange={(e) =>
                                setDraft((d) => ({ ...d, inventory: { ...d.inventory!, itemName: e.target.value } }))
                              }
                            />
                          </div>
                          <div>
                            <label className="text-[11px] font-bold text-[#646D8A]">Qty ({draft.inventory.unit})</label>
                            <input
                              type="number"
                              className="mt-0.5 w-full rounded-lg border border-[#E6DDD0] px-2.5 py-1.5 text-xs"
                              value={draft.inventory.quantity}
                              onChange={(e) =>
                                setDraft((d) => ({
                                  ...d,
                                  inventory: { ...d.inventory!, quantity: Number(e.target.value) },
                                }))
                              }
                            />
                          </div>
                          <div>
                            <label className="text-[11px] font-bold text-[#646D8A]">Rate (₹)</label>
                            <input
                              type="number"
                              className="mt-0.5 w-full rounded-lg border border-[#E6DDD0] px-2.5 py-1.5 text-xs"
                              value={draft.inventory.sellingPrice}
                              onChange={(e) =>
                                setDraft((d) => ({
                                  ...d,
                                  inventory: { ...d.inventory!, sellingPrice: Number(e.target.value) },
                                }))
                              }
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* SITE MATERIAL DRAFT */}
                  {result.intent === 'SITE_MATERIAL' && draft.siteMaterial && (
                    <div className="space-y-3 rounded-xl bg-white p-3.5 border border-[#EDE6DC]">
                      <div className="grid gap-2 sm:grid-cols-3">
                        <div>
                          <label className="text-[11px] font-bold text-[#646D8A]">Site Name</label>
                          <input
                            className="mt-0.5 w-full rounded-lg border border-[#E6DDD0] px-2.5 py-1.5 text-xs font-semibold"
                            value={draft.siteMaterial.siteName}
                            onChange={(e) =>
                              setDraft((d) => ({
                                ...d,
                                siteMaterial: { ...d.siteMaterial!, siteName: e.target.value },
                              }))
                            }
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-bold text-[#646D8A]">Delivery Date</label>
                          <input
                            type="date"
                            className="mt-0.5 w-full rounded-lg border border-[#E6DDD0] px-2.5 py-1.5 text-xs"
                            value={draft.siteMaterial.deliveryDate}
                            onChange={(e) =>
                              setDraft((d) => ({
                                ...d,
                                siteMaterial: { ...d.siteMaterial!, deliveryDate: e.target.value },
                              }))
                            }
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-bold text-[#646D8A]">Status</label>
                          <select
                            className="mt-0.5 w-full rounded-lg border border-[#E6DDD0] px-2.5 py-1.5 text-xs font-semibold"
                            value={draft.siteMaterial.status}
                            onChange={(e) =>
                              setDraft((d) => ({
                                ...d,
                                siteMaterial: {
                                  ...d.siteMaterial!,
                                  status: e.target.value as 'Needed' | 'To Order' | 'Purchased',
                                },
                              }))
                            }
                          >
                            <option value="Needed">Needed</option>
                            <option value="To Order">To Order</option>
                            <option value="Purchased">Purchased</option>
                          </select>
                        </div>
                      </div>
                      {draft.siteMaterial.items.map((m, idx) => (
                        <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                          <input
                            className="col-span-6 rounded-lg border border-[#E6DDD0] px-2 py-1.5 text-xs"
                            value={m.materialName}
                            onChange={(e) => {
                              const items = [...draft.siteMaterial!.items];
                              items[idx] = { ...items[idx], materialName: e.target.value };
                              setDraft((d) => ({ ...d, siteMaterial: { ...d.siteMaterial!, items } }));
                            }}
                          />
                          <input
                            type="number"
                            className="col-span-3 rounded-lg border border-[#E6DDD0] px-2 py-1.5 text-xs"
                            value={m.quantity}
                            onChange={(e) => {
                              const items = [...draft.siteMaterial!.items];
                              items[idx] = { ...items[idx], quantity: Number(e.target.value) };
                              setDraft((d) => ({ ...d, siteMaterial: { ...d.siteMaterial!, items } }));
                            }}
                          />
                          <input
                            className="col-span-3 rounded-lg border border-[#E6DDD0] px-2 py-1.5 text-xs"
                            value={m.unit}
                            onChange={(e) => {
                              const items = [...draft.siteMaterial!.items];
                              items[idx] = { ...items[idx], unit: e.target.value };
                              setDraft((d) => ({ ...d, siteMaterial: { ...d.siteMaterial!, items } }));
                            }}
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {/* FIELD JOB INVOICE DRAFT */}
                  {result.intent === 'FIELD_JOB_INVOICE' && draft.fieldJob && (
                    <div className="space-y-2.5 rounded-xl bg-white p-3.5 border border-[#EDE6DC]">
                      <div className="grid gap-2 sm:grid-cols-3">
                        <div>
                          <label className="text-[11px] font-bold text-[#646D8A]">Site Name</label>
                          <input
                            className="mt-0.5 w-full rounded-lg border border-[#E6DDD0] px-2.5 py-1.5 text-xs font-semibold"
                            value={draft.fieldJob.siteName}
                            onChange={(e) =>
                              setDraft((d) => ({ ...d, fieldJob: { ...d.fieldJob!, siteName: e.target.value } }))
                            }
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-bold text-[#646D8A]">Customer Name</label>
                          <input
                            className="mt-0.5 w-full rounded-lg border border-[#E6DDD0] px-2.5 py-1.5 text-xs font-semibold"
                            value={draft.fieldJob.customerName}
                            onChange={(e) =>
                              setDraft((d) => ({ ...d, fieldJob: { ...d.fieldJob!, customerName: e.target.value } }))
                            }
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-bold text-[#646D8A]">Labour Charge (₹)</label>
                          <input
                            type="number"
                            className="mt-0.5 w-full rounded-lg border border-[#E6DDD0] px-2.5 py-1.5 text-xs font-semibold"
                            value={draft.fieldJob.labourCharge}
                            onChange={(e) =>
                              setDraft((d) => ({
                                ...d,
                                fieldJob: { ...d.fieldJob!, labourCharge: Number(e.target.value) },
                              }))
                            }
                          />
                        </div>
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-[#646D8A]">English Invoice Description</label>
                        <textarea
                          rows={2}
                          className="mt-0.5 w-full rounded-lg border border-[#E6DDD0] px-2.5 py-1.5 text-xs"
                          value={draft.fieldJob.englishDescription}
                          onChange={(e) =>
                            setDraft((d) => ({
                              ...d,
                              fieldJob: { ...d.fieldJob!, englishDescription: e.target.value },
                            }))
                          }
                        />
                      </div>
                    </div>
                  )}

                  {/* Confirm / Discard buttons */}
                  {result.intent !== 'CALCULATION' &&
                    result.intent !== 'INVENTORY_SEARCH' &&
                    result.intent !== 'UNKNOWN' && (
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setUiState('idle');
                            setResult(null);
                          }}
                          className="rounded-xl border border-[#E6DDD0] bg-white px-4 py-2 text-xs font-bold text-[#31395E]"
                        >
                          Discard
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={handleConfirmSave}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          {saving ? 'Saving...' : 'Confirm & Save'}
                        </button>
                      </div>
                    )}
                </div>
              )}

              {/* Trade-Specific "Try Saying..." Demo Suggestions */}
              <div>
                <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-orange-700">
                  <Sparkles className="h-3.5 w-3.5" /> Try Saying... (Demo Samples for {user.trade})
                </p>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {suggestions.map((s) => (
                    <button
                      key={s.command}
                      type="button"
                      onClick={() => {
                        setManualText(s.command);
                        runPipeline(s.command, 'demo-sample');
                      }}
                      className="rounded-xl border border-[#EDE6DC] bg-[#FFFBF5] p-2.5 text-left hover:border-orange-400 transition"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-orange-600">{s.label}</span>
                        <span className="text-[10px] font-semibold text-[#646D8A]">{s.intentHint}</span>
                      </div>
                      <p className="mt-1 text-xs text-[#171C34] font-medium">"{s.command}"</p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
