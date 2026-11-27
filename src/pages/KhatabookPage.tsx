import { useCallback, useEffect, useState } from 'react';
import { BookOpen, Calendar, FileDown } from 'lucide-react';
import type { KhataEntry } from '../../shared/types';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';
import { downloadKhataBillPdf } from '../utils/pdfGenerator';
import { UI_TEXT } from '../i18n/translations';

export default function KhatabookPage() {
  const { user, uiLang } = useAuth();
  const t = UI_TEXT[uiLang];

  const [entries, setEntries] = useState<KhataEntry[]>([]);
  const [summary, setSummary] = useState({ totalSales: 0, totalUdhaar: 0, totalExpenses: 0, netProfit: 0 });
  const [dateFilter, setDateFilter] = useState('');

  const loadKhata = useCallback(async () => {
    const url = dateFilter ? `/api/khata?date=${encodeURIComponent(dateFilter)}` : '/api/khata';
    const res = await apiFetch<{ entries: KhataEntry[]; summary: typeof summary }>(url);
    setEntries(res.entries);
    setSummary(res.summary);
  }, [dateFilter]);

  useEffect(() => {
    loadKhata();
    const handler = () => loadKhata();
    window.addEventListener('vaani:data-updated', handler);
    return () => window.removeEventListener('vaani:data-updated', handler);
  }, [loadKhata]);

  if (!user) return null;

  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      <Navbar />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-slate-900">
            <BookOpen className="h-6 w-6 text-blue-600" /> {t.khatabook}
          </h1>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-slate-500" />
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
            />
            {dateFilter && (
              <button
                type="button"
                onClick={() => setDateFilter('')}
                className="rounded-xl bg-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700"
              >
                {t.allDates}
              </button>
            )}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs font-semibold text-slate-500">{t.totalSales}</div>
            <div className="mt-1 text-2xl font-extrabold">₹{summary.totalSales}</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs font-semibold text-slate-500">{t.pendingUdhaar}</div>
            <div className="mt-1 text-2xl font-extrabold text-amber-700">₹{summary.totalUdhaar}</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs font-semibold text-slate-500">{t.netProfit}</div>
            <div className="mt-1 text-2xl font-extrabold text-emerald-700">+₹{summary.netProfit}</div>
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2 pr-3">Date</th>
                <th className="py-2 pr-3">Type</th>
                <th className="py-2 pr-3">Customer</th>
                <th className="py-2 pr-3">Items / Details</th>
                <th className="py-2 pr-3 text-right">Amount</th>
                <th className="py-2 pr-3 text-right">Profit</th>
                <th className="py-2 text-right">Invoice</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {entries.map((k) => (
                <tr key={k.id} className="hover:bg-slate-50">
                  <td className="py-3 pr-3 font-medium text-slate-600">{k.date}</td>
                  <td className="py-3 pr-3">
                    <span
                      className={`rounded-full px-2 py-0.5 font-bold uppercase ${
                        k.type === 'udhaar' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {k.type}
                    </span>
                  </td>
                  <td className="py-3 pr-3 font-semibold text-slate-900">{k.customerName}</td>
                  <td className="py-3 pr-3 text-slate-600">
                    {k.items.length > 0
                      ? k.items.map((i) => `${i.name} (${i.qty} ${i.unit})`).join(', ')
                      : k.description}
                  </td>
                  <td className="py-3 pr-3 text-right font-bold text-slate-900">₹{k.totalAmount}</td>
                  <td className="py-3 pr-3 text-right font-semibold text-emerald-700">+₹{k.profitAmount}</td>
                  <td className="py-3 text-right">
                    <button
                      type="button"
                      onClick={() => downloadKhataBillPdf(k, user.businessName)}
                      className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 font-bold text-blue-700 hover:bg-blue-100"
                    >
                      <FileDown className="h-3.5 w-3.5" /> PDF
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
