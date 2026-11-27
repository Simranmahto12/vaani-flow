import { Wrench, ClipboardList, FileText, Download, IndianRupee } from 'lucide-react';
import type { FieldInvoice, ModuleId, SiteMaterial } from '../../shared/types';
import { apiFetch } from '../api/client';
import { downloadEnglishInvoicePdf } from '../utils/pdfGenerator';

interface Props {
  modules: ModuleId[];
  businessName: string;
  materials: SiteMaterial[];
  invoices: FieldInvoice[];
  onRefresh: () => void;
}

export default function FieldWorkerPanel({
  modules,
  businessName,
  materials,
  invoices,
  onRefresh,
}: Props) {
  const uniqueSites = Array.from(new Set(materials.map((m) => m.siteName)));
  const pendingCount = materials.filter((m) => m.status !== 'done').length;
  const totalEarnings = invoices.reduce((sum, inv) => sum + inv.totalAmount, 0);

  async function cycleStatus(item: SiteMaterial) {
    const next =
      item.status === 'needed' ? 'to_order' : item.status === 'to_order' ? 'done' : 'needed';
    await apiFetch(`/api/sites/materials/${item.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: next }),
    });
    onRefresh();
  }

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Active Sites</span>
            <Wrench className="h-4 w-4 text-blue-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">{uniqueSites.length}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Pending Materials</span>
            <ClipboardList className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-amber-700">{pendingCount}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>English Invoices</span>
            <FileText className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">{invoices.length}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Total Billed</span>
            <IndianRupee className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-emerald-700">₹{totalEarnings}</div>
        </div>
      </div>

      {/* Site-Wise Material Tracker */}
      {modules.includes('site_materials') && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-4 flex items-center gap-2 text-base font-bold text-slate-900">
            <ClipboardList className="h-5 w-5 text-blue-600" /> Site-Wise Material &amp; Procurement Tracker
          </h3>
          {uniqueSites.length === 0 ? (
            <p className="text-sm text-slate-500">
              No site materials logged yet. Speak: &ldquo;Andheri site pe 2 copper pipe aur 1 capacitor kal mangwana hai&rdquo;
            </p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {uniqueSites.map((site) => (
                <div key={site} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="mb-2.5 font-bold text-slate-900">{site}</div>
                  <div className="space-y-2">
                    {materials
                      .filter((m) => m.siteName === site)
                      .map((mat) => (
                        <div
                          key={mat.id}
                          className="flex items-center justify-between rounded-lg bg-white px-3 py-2 text-xs shadow-sm"
                        >
                          <div>
                            <span className="font-semibold text-slate-800">{mat.itemName}</span>
                            <span className="ml-1.5 text-slate-500">
                              ({mat.qty} {mat.unit})
                            </span>
                            {mat.dueDate && (
                              <span className="ml-2 text-[11px] text-blue-600">{mat.dueDate}</span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => cycleStatus(mat)}
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                              mat.status === 'done'
                                ? 'bg-emerald-100 text-emerald-700'
                                : mat.status === 'to_order'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-blue-100 text-blue-700'
                            }`}
                          >
                            {mat.status.replace('_', ' ')}
                          </button>
                        </div>
                      ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Regional Voice -> Downloadable English PDF Invoices */}
      {modules.includes('field_invoice') && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-4 flex items-center gap-2 text-base font-bold text-slate-900">
            <FileText className="h-5 w-5 text-blue-600" /> English PDF Invoices (Generated from Regional Voice)
          </h3>
          <div className="space-y-3">
            {invoices.map((inv) => (
              <div
                key={inv.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center"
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
                  <p className="mt-0.5 text-[11px] italic text-slate-400">
                    Voice: &ldquo;{inv.originalTranscript}&rdquo;
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-lg font-extrabold text-slate-900">₹{inv.totalAmount}</span>
                  <button
                    type="button"
                    onClick={() => downloadEnglishInvoicePdf(inv, businessName)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-700"
                  >
                    <Download className="h-3.5 w-3.5" /> Download PDF
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
