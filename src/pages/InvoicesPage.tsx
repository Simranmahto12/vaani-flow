import { useCallback, useEffect, useState } from 'react';
import { FileText, Download } from 'lucide-react';
import type { FieldInvoice, KhataEntry } from '../../shared/types';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';
import VoiceCommandBar from '../components/VoiceCommandBar';
import { downloadEnglishInvoicePdf, downloadKhataBillPdf } from '../utils/pdfGenerator';
import { UI_TEXT } from '../i18n/translations';

export default function InvoicesPage() {
  const { user, voiceLang, uiLang } = useAuth();
  const t = UI_TEXT[uiLang];
  const [fieldInvoices, setFieldInvoices] = useState<FieldInvoice[]>([]);
  const [khataBills, setKhataBills] = useState<KhataEntry[]>([]);

  const loadInvoices = useCallback(async () => {
    if (!user) return;
    if (user.role === 'field_worker') {
      const res = await apiFetch<{ invoices: FieldInvoice[] }>('/api/invoices');
      setFieldInvoices(res.invoices);
    } else {
      const res = await apiFetch<{ entries: KhataEntry[] }>('/api/khata');
      setKhataBills(res.entries);
    }
  }, [user]);

  useEffect(() => {
    loadInvoices();
    const handler = () => loadInvoices();
    window.addEventListener('vaani:data-updated', handler);
    return () => window.removeEventListener('vaani:data-updated', handler);
  }, [loadInvoices]);

  if (!user) return null;

  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      <Navbar />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-slate-900">
          <FileText className="h-6 w-6 text-blue-600" /> {t.invoices}
        </h1>

        <VoiceCommandBar role={user.role} language={voiceLang} onExecuted={() => loadInvoices()} />

        <div className="space-y-3">
          {user.role === 'field_worker'
            ? fieldInvoices.map((inv) => (
                <div
                  key={inv.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-slate-900 px-2 py-0.5 text-xs font-bold text-white">
                        {inv.invoiceNumber}
                      </span>
                      <span className="font-bold text-slate-900">{inv.customerName}</span>
                      <span className="text-xs text-slate-500">• {inv.date}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{inv.summary}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-lg font-extrabold text-slate-900">₹{inv.totalAmount}</span>
                    <button
                      type="button"
                      onClick={() => downloadEnglishInvoicePdf(inv, user.businessName)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
                    >
                      <Download className="h-3.5 w-3.5" /> Download PDF
                    </button>
                  </div>
                </div>
              ))
            : khataBills.map((b) => (
                <div
                  key={b.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">{b.customerName}</span>
                      <span className="text-xs text-slate-500">• {b.date}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{b.description}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-lg font-extrabold text-slate-900">₹{b.totalAmount}</span>
                    <button
                      type="button"
                      onClick={() => downloadKhataBillPdf(b, user.businessName)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
                    >
                      <Download className="h-3.5 w-3.5" /> Download Detailed PDF
                    </button>
                  </div>
                </div>
              ))}
        </div>
      </main>
    </div>
  );
}
