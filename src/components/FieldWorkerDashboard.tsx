import React, { useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  ClipboardList,
  FileText,
  IndianRupee,
  MapPin,
  PackageCheck,
  Plus,
  Trash2,
} from 'lucide-react';
import type { FieldJob, MaterialStatus, Site, SiteMaterial, UserProfile } from '../../shared/types';
import { api } from '../api/client';
import { InvoicePreviewModal } from './InvoicePreviewModal';

interface Props {
  user: UserProfile;
  sites: Site[];
  materials: SiteMaterial[];
  jobs: FieldJob[];
  onRefresh: () => Promise<void>;
  externalPreviewJob?: FieldJob | null;
  onClearExternalPreviewJob?: () => void;
}

export const FieldWorkerDashboard: React.FC<Props> = ({
  user,
  sites,
  materials,
  jobs,
  onRefresh,
  externalPreviewJob,
  onClearExternalPreviewJob,
}) => {
  const [tab, setTab] = useState<'sites' | 'materials' | 'jobs'>('materials');
  const [matFilter, setMatFilter] = useState<'All' | MaterialStatus>('All');
  const [previewJob, setPreviewJob] = useState<FieldJob | null>(null);

  // New site form
  const [siteForm, setSiteForm] = useState({ name: '', address: '', clientName: '', clientPhone: '' });

  // New material form
  const [matForm, setMatForm] = useState({
    siteName: sites[0]?.name ?? 'Primary Site',
    materialName: '',
    quantity: 1,
    unit: 'pcs',
    estimatedCost: 450,
    deliveryDate: new Date().toISOString().slice(0, 10),
  });

  // New job form
  const [jobForm, setJobForm] = useState({
    siteName: sites[0]?.name ?? 'Primary Site',
    customerName: '',
    customerPhone: '',
    siteAddress: '',
    englishDescription: '',
    labourCharge: 700,
  });

  const activeJobModal = externalPreviewJob ?? previewJob;

  const activeSitesCount = sites.filter((s) => s.status === 'Active').length;
  const pendingMaterialsCount = materials.filter((m) => m.status !== 'Purchased').length;
  const completedJobsCount = jobs.length;
  const totalEarnings = jobs.reduce((s, j) => s + j.totalAmount, 0);

  const filteredMaterials = materials.filter((m) => (matFilter === 'All' ? true : m.status === matFilter));

  const handleCreateSite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!siteForm.name.trim()) return;
    await api.createSite(siteForm);
    setSiteForm({ name: '', address: '', clientName: '', clientPhone: '' });
    await onRefresh();
  };

  const handleCreateMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matForm.materialName.trim()) return;
    await api.createSiteMaterials({
      siteName: matForm.siteName,
      deliveryDate: matForm.deliveryDate,
      status: 'Needed',
      items: [
        {
          materialName: matForm.materialName,
          quantity: matForm.quantity,
          unit: matForm.unit,
          estimatedCost: matForm.estimatedCost,
        },
      ],
    });
    setMatForm({ ...matForm, materialName: '' });
    await onRefresh();
  };

  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jobForm.customerName.trim() || !jobForm.englishDescription.trim()) return;
    const { job } = await api.createFieldJob({
      siteName: jobForm.siteName,
      customerName: jobForm.customerName,
      customerPhone: jobForm.customerPhone,
      siteAddress: jobForm.siteAddress || jobForm.siteName,
      originalDescription: jobForm.englishDescription,
      englishDescription: jobForm.englishDescription,
      labourCharge: jobForm.labourCharge,
      materials: [],
      status: 'Completed',
    });
    setJobForm({ ...jobForm, customerName: '', englishDescription: '' });
    await onRefresh();
    setPreviewJob(job);
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {[
          { id: 'materials' as const, label: 'Material Tracker & Checklist', icon: ClipboardList },
          { id: 'jobs' as const, label: 'Jobs & English Invoices', icon: FileText },
          { id: 'sites' as const, label: 'Site Management', icon: MapPin },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
              tab === id
                ? 'bg-[#171C34] text-white'
                : 'border border-[#EDE6DC] bg-white text-[#31395E] hover:border-orange-300'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {/* KPI CARDS */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#EDE6DC] bg-white p-4 shadow-card">
          <div className="flex items-center justify-between text-xs font-bold text-[#646D8A]">
            <span>Active Sites</span>
            <MapPin className="h-4 w-4 text-orange-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#171C34]">{activeSitesCount}</p>
          <p className="mt-0.5 text-[11px] text-[#646D8A]">{sites.length} total sites</p>
        </div>

        <div className="rounded-2xl border border-[#EDE6DC] bg-white p-4 shadow-card">
          <div className="flex items-center justify-between text-xs font-bold text-[#646D8A]">
            <span>Pending Materials</span>
            <PackageCheck className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-amber-700">{pendingMaterialsCount}</p>
          <p className="mt-0.5 text-[11px] text-[#646D8A]">Needed / To Order</p>
        </div>

        <div className="rounded-2xl border border-[#EDE6DC] bg-white p-4 shadow-card">
          <div className="flex items-center justify-between text-xs font-bold text-[#646D8A]">
            <span>Completed Jobs</span>
            <Briefcase className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#171C34]">{completedJobsCount}</p>
          <p className="mt-0.5 text-[11px] text-[#646D8A]">Ready for PDF invoice</p>
        </div>

        <div className="rounded-2xl border border-[#EDE6DC] bg-white p-4 shadow-card">
          <div className="flex items-center justify-between text-xs font-bold text-[#646D8A]">
            <span>Total Earnings</span>
            <IndianRupee className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-emerald-600">₹{totalEarnings.toLocaleString('en-IN')}</p>
          <p className="mt-0.5 text-[11px] text-[#646D8A]">Labour + billed materials</p>
        </div>
      </div>

      {/* MATERIAL TRACKER & PROCUREMENT CHECKLIST */}
      {tab === 'materials' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#EDE6DC] bg-white p-5 shadow-card">
            <h3 className="text-sm font-extrabold text-[#171C34]">Log Site Material Request</h3>
            <p className="text-xs text-[#646D8A]">
              Tip: Speak "Andheri site pe 2 copper pipes aur 1 capacitor kal mangwana hai" via the floating mic.
            </p>
            <form onSubmit={handleCreateMaterial} className="mt-3 grid gap-2 sm:grid-cols-6">
              <input
                required
                placeholder="Site Name"
                value={matForm.siteName}
                onChange={(e) => setMatForm({ ...matForm, siteName: e.target.value })}
                className="rounded-xl border border-[#E6DDD0] px-3 py-2 text-xs"
              />
              <input
                required
                placeholder="Material Name"
                value={matForm.materialName}
                onChange={(e) => setMatForm({ ...matForm, materialName: e.target.value })}
                className="rounded-xl border border-[#E6DDD0] px-3 py-2 text-xs sm:col-span-2"
              />
              <input
                type="number"
                value={matForm.quantity}
                onChange={(e) => setMatForm({ ...matForm, quantity: Number(e.target.value) })}
                className="rounded-xl border border-[#E6DDD0] px-3 py-2 text-xs"
              />
              <input
                type="date"
                value={matForm.deliveryDate}
                onChange={(e) => setMatForm({ ...matForm, deliveryDate: e.target.value })}
                className="rounded-xl border border-[#E6DDD0] px-3 py-2 text-xs"
              />
              <button type="submit" className="rounded-xl bg-orange-600 px-4 py-2 text-xs font-bold text-white">
                <Plus className="inline h-3.5 w-3.5" /> Add
              </button>
            </form>
          </div>

          <div className="rounded-2xl border border-[#EDE6DC] bg-white p-5 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-extrabold text-[#171C34]">Procurement Checklist</h3>
              <div className="flex gap-1.5 text-xs font-bold">
                {(['All', 'Needed', 'To Order', 'Purchased'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setMatFilter(status)}
                    className={`rounded-lg px-3 py-1.5 ${
                      matFilter === status ? 'bg-orange-600 text-white' : 'bg-[#FFFBF5] text-[#475073]'
                    }`}
                  >
                    {status}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 space-y-2.5">
              {filteredMaterials.map((m) => (
                <div
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#EDE6DC] bg-[#FFFBF5] p-3.5 text-xs"
                >
                  <div>
                    <p className="text-sm font-extrabold text-[#171C34]">
                      {m.materialName} ({m.quantity} {m.unit})
                    </p>
                    <p className="text-[#646D8A]">
                      {m.siteName} • Needed by: <strong>{m.deliveryDate || 'ASAP'}</strong>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={m.status}
                      onChange={async (e) => {
                        await api.updateSiteMaterial(m.id, { status: e.target.value as MaterialStatus });
                        await onRefresh();
                      }}
                      className={`rounded-lg border px-2.5 py-1.5 font-bold ${
                        m.status === 'Purchased'
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                          : m.status === 'To Order'
                            ? 'border-amber-300 bg-amber-50 text-amber-800'
                            : 'border-orange-300 bg-orange-50 text-orange-800'
                      }`}
                    >
                      <option value="Needed">Needed</option>
                      <option value="To Order">To Order</option>
                      <option value="Purchased">Purchased / Done</option>
                    </select>
                    <button
                      type="button"
                      onClick={async () => {
                        await api.deleteSiteMaterial(m.id);
                        await onRefresh();
                      }}
                      className="text-red-500 p-1"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* JOBS & ENGLISH INVOICES */}
      {tab === 'jobs' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#EDE6DC] bg-white p-5 shadow-card">
            <h3 className="text-sm font-extrabold text-[#171C34]">Log Completed Job & Generate English PDF Invoice</h3>
            <form onSubmit={handleCreateJob} className="mt-3 grid gap-3 sm:grid-cols-2">
              <input
                required
                placeholder="Site Name"
                value={jobForm.siteName}
                onChange={(e) => setJobForm({ ...jobForm, siteName: e.target.value })}
                className="rounded-xl border border-[#E6DDD0] px-3 py-2 text-xs"
              />
              <input
                required
                placeholder="Customer Name"
                value={jobForm.customerName}
                onChange={(e) => setJobForm({ ...jobForm, customerName: e.target.value })}
                className="rounded-xl border border-[#E6DDD0] px-3 py-2 text-xs"
              />
              <input
                placeholder="Site Address"
                value={jobForm.siteAddress}
                onChange={(e) => setJobForm({ ...jobForm, siteAddress: e.target.value })}
                className="rounded-xl border border-[#E6DDD0] px-3 py-2 text-xs"
              />
              <input
                type="number"
                placeholder="Labour Charge (₹)"
                value={jobForm.labourCharge}
                onChange={(e) => setJobForm({ ...jobForm, labourCharge: Number(e.target.value) })}
                className="rounded-xl border border-[#E6DDD0] px-3 py-2 text-xs"
              />
              <textarea
                required
                rows={2}
                placeholder="Completed Work Summary"
                value={jobForm.englishDescription}
                onChange={(e) => setJobForm({ ...jobForm, englishDescription: e.target.value })}
                className="rounded-xl border border-[#E6DDD0] px-3 py-2 text-xs sm:col-span-2"
              />
              <button type="submit" className="rounded-xl bg-orange-600 px-5 py-2.5 text-xs font-bold text-white sm:w-max">
                Create Job & Preview English Invoice
              </button>
            </form>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {jobs.map((j) => (
              <div key={j.id} className="rounded-2xl border border-[#EDE6DC] bg-white p-5 shadow-card">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800">
                      {j.invoiceNumber} • {j.status}
                    </span>
                    <h4 className="mt-2 text-base font-extrabold text-[#171C34]">{j.customerName}</h4>
                    <p className="text-xs text-[#646D8A]">{j.siteName}</p>
                  </div>
                  <p className="text-lg font-extrabold text-emerald-700">₹{j.totalAmount}</p>
                </div>
                <p className="mt-3 text-xs text-[#31395E]">{j.englishDescription}</p>
                <div className="mt-4 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setPreviewJob(j)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#171C34] px-4 py-2 text-xs font-bold text-white hover:bg-[#232946]"
                  >
                    <FileText className="h-3.5 w-3.5" /> Preview & Download English PDF
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SITE MANAGEMENT */}
      {tab === 'sites' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#EDE6DC] bg-white p-5 shadow-card">
            <h3 className="text-sm font-extrabold text-[#171C34]">Add New Job Site</h3>
            <form onSubmit={handleCreateSite} className="mt-3 grid gap-2 sm:grid-cols-4">
              <input
                required
                placeholder="Site Name (e.g. Juhu Residency)"
                value={siteForm.name}
                onChange={(e) => setSiteForm({ ...siteForm, name: e.target.value })}
                className="rounded-xl border border-[#E6DDD0] px-3 py-2 text-xs"
              />
              <input
                placeholder="Site Address"
                value={siteForm.address}
                onChange={(e) => setSiteForm({ ...siteForm, address: e.target.value })}
                className="rounded-xl border border-[#E6DDD0] px-3 py-2 text-xs"
              />
              <input
                placeholder="Client Name"
                value={siteForm.clientName}
                onChange={(e) => setSiteForm({ ...siteForm, clientName: e.target.value })}
                className="rounded-xl border border-[#E6DDD0] px-3 py-2 text-xs"
              />
              <button type="submit" className="rounded-xl bg-orange-600 px-4 py-2 text-xs font-bold text-white">
                Add Site
              </button>
            </form>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {sites.map((s) => (
              <div key={s.id} className="rounded-2xl border border-[#EDE6DC] bg-white p-5 shadow-card">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-extrabold text-[#171C34]">{s.name}</h4>
                  <button
                    type="button"
                    onClick={async () => {
                      const next = s.status === 'Active' ? 'Completed' : 'Active';
                      await api.updateSite(s.id, { status: next });
                      await onRefresh();
                    }}
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      s.status === 'Active' ? 'bg-orange-100 text-orange-800' : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    <CheckCircle2 className="mr-1 inline h-3 w-3" />
                    {s.status}
                  </button>
                </div>
                <p className="mt-2 text-xs text-[#646D8A]">{s.address || 'Address not specified'}</p>
                <p className="mt-1 text-xs font-semibold text-[#31395E]">Client: {s.clientName || 'N/A'}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeJobModal && (
        <InvoicePreviewModal
          job={activeJobModal}
          user={user}
          onClose={() => {
            setPreviewJob(null);
            onClearExternalPreviewJob?.();
          }}
          onUpdated={onRefresh}
        />
      )}
    </div>
  );
};
