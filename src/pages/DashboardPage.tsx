import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  IndianRupee,
  BookOpen,
  TrendingUp,
  AlertTriangle,
  Calculator,
  Package,
  Wrench,
  FileText,
  GraduationCap,
  ArrowRight,
  ClipboardList,
} from 'lucide-react';
import type { FieldInvoice, InventoryItem, KhataEntry, SiteMaterial } from '../../shared/types';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';
import VoiceCommandBar from '../components/VoiceCommandBar';
import { UI_TEXT } from '../i18n/translations';

export default function DashboardPage() {
  const { user, uiLang, voiceLang } = useAuth();
  const t = UI_TEXT[uiLang];

  const [ollamaStatus, setOllamaStatus] = useState<{ available: boolean; activeModel: string | null }>({
    available: false,
    activeModel: null,
  });
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [khata, setKhata] = useState<KhataEntry[]>([]);
  const [summary, setSummary] = useState({ totalSales: 0, totalUdhaar: 0, totalExpenses: 0, netProfit: 0 });
  const [materials, setMaterials] = useState<SiteMaterial[]>([]);
  const [invoices, setInvoices] = useState<FieldInvoice[]>([]);

  const loadData = useCallback(async () => {
    if (!user) return;
    const health = await apiFetch<{ ollama: { available: boolean; activeModel: string | null } }>('/api/health');
    setOllamaStatus(health.ollama);

    if (user.role === 'field_worker') {
      const [m, inv] = await Promise.all([
        apiFetch<{ materials: SiteMaterial[] }>('/api/sites/materials'),
        apiFetch<{ invoices: FieldInvoice[] }>('/api/invoices'),
      ]);
      setMaterials(m.materials);
      setInvoices(inv.invoices);
    } else {
      const [inv, kh] = await Promise.all([
        apiFetch<{ items: InventoryItem[] }>('/api/inventory'),
        apiFetch<{ entries: KhataEntry[]; summary: typeof summary }>('/api/khata'),
      ]);
      setInventory(inv.items);
      setKhata(kh.entries);
      setSummary(kh.summary);
    }
  }, [user]);

  useEffect(() => {
    loadData();
    const handler = () => loadData();
    window.addEventListener('vaani:data-updated', handler);
    return () => window.removeEventListener('vaani:data-updated', handler);
  }, [loadData]);

  if (!user) return null;

  const lowStockCount = inventory.filter((i) => i.stock <= i.lowStockThreshold).length;
  const uniqueSites = new Set(materials.map((m) => m.siteName)).size;
  const pendingMaterials = materials.filter((m) => m.status !== 'done').length;
  const totalBilled = invoices.reduce((s, i) => s + i.totalAmount, 0);

  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      <Navbar ollamaOnline={ollamaStatus.available} ollamaModel={ollamaStatus.activeModel} />

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">{user.businessName}</h1>
          <p className="text-xs text-slate-500">
            {t.home} • {user.name} ({user.subCategory})
          </p>
        </div>

        <VoiceCommandBar role={user.role} language={voiceLang} onExecuted={() => loadData()} />

        {/* Clean Overview KPIs */}
        {user.role === 'field_worker' ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex justify-between text-xs font-semibold text-slate-500">
                <span>{t.activeSites}</span>
                <Wrench className="h-4 w-4 text-blue-600" />
              </div>
              <div className="mt-2 text-2xl font-extrabold">{uniqueSites}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex justify-between text-xs font-semibold text-slate-500">
                <span>{t.pendingMaterials}</span>
                <ClipboardList className="h-4 w-4 text-amber-600" />
              </div>
              <div className="mt-2 text-2xl font-extrabold text-amber-700">{pendingMaterials}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex justify-between text-xs font-semibold text-slate-500">
                <span>{t.invoices}</span>
                <FileText className="h-4 w-4 text-emerald-600" />
              </div>
              <div className="mt-2 text-2xl font-extrabold">{invoices.length}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex justify-between text-xs font-semibold text-slate-500">
                <span>{t.totalBilled}</span>
                <IndianRupee className="h-4 w-4 text-emerald-600" />
              </div>
              <div className="mt-2 text-2xl font-extrabold text-emerald-700">₹{totalBilled}</div>
            </div>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex justify-between text-xs font-semibold text-slate-500">
                <span>{t.totalSales}</span>
                <IndianRupee className="h-4 w-4 text-blue-600" />
              </div>
              <div className="mt-2 text-2xl font-extrabold">₹{summary.totalSales}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex justify-between text-xs font-semibold text-slate-500">
                <span>{t.pendingUdhaar}</span>
                <BookOpen className="h-4 w-4 text-amber-600" />
              </div>
              <div className="mt-2 text-2xl font-extrabold text-amber-700">₹{summary.totalUdhaar}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex justify-between text-xs font-semibold text-slate-500">
                <span>{t.netProfit}</span>
                <TrendingUp className="h-4 w-4 text-emerald-600" />
              </div>
              <div className="mt-2 text-2xl font-extrabold text-emerald-700">+₹{summary.netProfit}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex justify-between text-xs font-semibold text-slate-500">
                <span>{t.lowStock}</span>
                <AlertTriangle className="h-4 w-4 text-red-500" />
              </div>
              <div className="mt-2 text-2xl font-extrabold">{lowStockCount}</div>
            </div>
          </div>
        )}

        {/* Quick Navigation Cards to Dedicated Feature Pages */}
        <div>
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-500">{t.quickActions}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {user.role !== 'field_worker' ? (
              <>
                <Link
                  to="/billing"
                  className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-400"
                >
                  <Calculator className="mb-3 h-6 w-6 text-blue-600" />
                  <div className="flex items-center justify-between font-bold text-slate-900">
                    {t.billing} <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-blue-600" />
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{t.billingCardDesc}</p>
                </Link>
                <Link
                  to="/inventory"
                  className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-400"
                >
                  <Package className="mb-3 h-6 w-6 text-blue-600" />
                  <div className="flex items-center justify-between font-bold text-slate-900">
                    {t.inventory} <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-blue-600" />
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{t.inventoryCardDesc}</p>
                </Link>
                <Link
                  to="/khatabook"
                  className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-400"
                >
                  <BookOpen className="mb-3 h-6 w-6 text-blue-600" />
                  <div className="flex items-center justify-between font-bold text-slate-900">
                    {t.khatabook} <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-blue-600" />
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{t.khatabookCardDesc}</p>
                </Link>
              </>
            ) : (
              <>
                <Link
                  to="/sites"
                  className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-400"
                >
                  <ClipboardList className="mb-3 h-6 w-6 text-blue-600" />
                  <div className="flex items-center justify-between font-bold text-slate-900">
                    {t.sites} <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-blue-600" />
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{t.sitesCardDesc}</p>
                </Link>
                <Link
                  to="/invoices"
                  className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-400"
                >
                  <FileText className="mb-3 h-6 w-6 text-blue-600" />
                  <div className="flex items-center justify-between font-bold text-slate-900">
                    {t.invoices} <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-blue-600" />
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{t.invoicesCardDesc}</p>
                </Link>
              </>
            )}

            <Link
              to="/learning"
              className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-400"
            >
              <GraduationCap className="mb-3 h-6 w-6 text-indigo-600" />
              <div className="flex items-center justify-between font-bold text-slate-900">
                {t.learning} <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-indigo-600" />
              </div>
              <p className="mt-1 text-xs text-slate-500">{t.learningCardDesc}</p>
            </Link>
          </div>
        </div>

        {/* Recent Activity */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-sm font-bold text-slate-900">{t.recentActivity}</h2>
          {user.role === 'field_worker' ? (
            <div className="space-y-2 text-xs">
              {invoices.slice(0, 3).map((inv) => (
                <div key={inv.id} className="flex justify-between rounded-xl bg-slate-50 px-3 py-2">
                  <span className="font-semibold text-slate-800">
                    {inv.invoiceNumber} — {inv.customerName}
                  </span>
                  <span className="font-bold text-emerald-700">₹{inv.totalAmount}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-2 text-xs">
              {khata.slice(0, 4).map((k) => (
                <div key={k.id} className="flex justify-between rounded-xl bg-slate-50 px-3 py-2">
                  <span className="font-semibold text-slate-800">
                    {k.customerName} — {k.description}
                  </span>
                  <span className="font-bold text-slate-900">₹{k.totalAmount}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
