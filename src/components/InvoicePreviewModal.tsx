import React, { useState } from 'react';
import { Check, Copy, Download, Printer, X } from 'lucide-react';
import type { FieldJob, UserProfile } from '../../shared/types';
import { downloadEnglishInvoicePdf } from '../utils/pdfInvoice';
import { api } from '../api/client';

interface Props {
  job: FieldJob;
  user: UserProfile;
  onClose: () => void;
  onUpdated: () => Promise<void> | void;
}

export const InvoicePreviewModal: React.FC<Props> = ({ job, user, onClose, onUpdated }) => {
  const [customerName, setCustomerName] = useState(job.customerName);
  const [customerPhone, setCustomerPhone] = useState(job.customerPhone);
  const [siteAddress, setSiteAddress] = useState(job.siteAddress);
  const [englishDescription, setEnglishDescription] = useState(job.englishDescription);
  const [labourCharge, setLabourCharge] = useState(job.labourCharge);
  const [materials, setMaterials] = useState(job.materials);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  const materialsTotal = materials.reduce((s, m) => s + Number(m.quantity) * Number(m.rate), 0);
  const grandTotal = Math.round(Number(labourCharge) + materialsTotal);

  const currentJobSnapshot: FieldJob = {
    ...job,
    customerName,
    customerPhone,
    siteAddress,
    englishDescription,
    labourCharge: Number(labourCharge),
    materials: materials.map((m) => ({ ...m, total: Math.round(m.quantity * m.rate) })),
    materialsTotal: Math.round(materialsTotal),
    totalAmount: grandTotal,
    status: 'Invoiced',
  };

  const persistEdits = async () => {
    setSaving(true);
    try {
      await api.updateFieldJob(job.id, {
        customerName,
        customerPhone,
        siteAddress,
        englishDescription,
        labourCharge: Number(labourCharge),
        materials: currentJobSnapshot.materials,
        status: 'Invoiced',
      });
      await onUpdated();
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadPdf = async () => {
    await persistEdits();
    downloadEnglishInvoicePdf(currentJobSnapshot, user);
  };

  const handleCopySummary = () => {
    const summary = [
      `*${user.businessName || user.name} — Service Invoice*`,
      `Invoice #: ${job.invoiceNumber}`,
      `Date: ${job.createdAt.slice(0, 10)}`,
      `Customer: ${customerName}`,
      `Site: ${job.siteName} (${siteAddress})`,
      `Work Summary: ${englishDescription}`,
      `Labour: ₹${labourCharge}`,
      ...materials.map((m) => `• ${m.name} (${m.quantity} ${m.unit}): ₹${m.quantity * m.rate}`),
      `*Grand Total: ₹${grandTotal}*`,
      `Generated with Vaani Flow`,
    ].join('\n');
    navigator.clipboard.writeText(summary).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#EDE6DC] pb-4 no-print">
          <div>
            <h2 className="text-lg font-extrabold text-[#171C34]">English Invoice Preview & Editor</h2>
            <p className="text-xs text-[#646D8A]">Edit any field before downloading PDF or sharing summary</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Printable / Editable Invoice Body */}
        <div className="mt-5 space-y-5 rounded-2xl border border-[#EDE6DC] bg-[#FFFBF5] p-5">
          <div className="flex flex-wrap justify-between gap-4 border-b border-[#EDE6DC] pb-4">
            <div>
              <h3 className="text-lg font-extrabold text-[#171C34]">{user.businessName || user.name}</h3>
              <p className="text-xs text-[#475073]">{user.trade} Services</p>
              {user.businessAddress && <p className="text-xs text-[#646D8A]">{user.businessAddress}</p>}
              {user.businessPhone && <p className="text-xs text-[#646D8A]">Phone: {user.businessPhone}</p>}
            </div>
            <div className="text-right">
              <p className="text-xs font-extrabold uppercase tracking-wider text-orange-600">Service Invoice</p>
              <p className="text-sm font-bold text-[#171C34]">{job.invoiceNumber}</p>
              <p className="text-xs text-[#646D8A]">Date: {job.createdAt.slice(0, 10)}</p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-[11px] font-bold text-[#646D8A]">Customer Name</label>
              <input
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="mt-0.5 w-full rounded-lg border border-[#E6DDD0] bg-white px-3 py-1.5 text-sm font-semibold"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-[#646D8A]">Customer Phone</label>
              <input
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="mt-0.5 w-full rounded-lg border border-[#E6DDD0] bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-[11px] font-bold text-[#646D8A]">Site Address</label>
              <input
                value={siteAddress}
                onChange={(e) => setSiteAddress(e.target.value)}
                className="mt-0.5 w-full rounded-lg border border-[#E6DDD0] bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-[11px] font-bold text-[#646D8A]">
                English Work Description (Converted from: "{job.originalDescription}")
              </label>
              <textarea
                rows={2}
                value={englishDescription}
                onChange={(e) => setEnglishDescription(e.target.value)}
                className="mt-0.5 w-full rounded-lg border border-[#E6DDD0] bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>

          {/* Itemised Charges */}
          <div className="rounded-xl bg-white p-4 border border-[#EDE6DC] space-y-2.5">
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold text-[#171C34]">Skilled Labour & Service Charge</span>
              <input
                type="number"
                value={labourCharge}
                onChange={(e) => setLabourCharge(Number(e.target.value))}
                className="w-28 rounded-lg border border-[#E6DDD0] px-2.5 py-1 text-right font-bold"
              />
            </div>

            {materials.map((m, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center text-xs">
                <input
                  value={m.name}
                  onChange={(e) => {
                    const next = [...materials];
                    next[idx] = { ...next[idx], name: e.target.value };
                    setMaterials(next);
                  }}
                  className="col-span-6 rounded-lg border border-[#E6DDD0] px-2 py-1"
                />
                <input
                  type="number"
                  value={m.quantity}
                  onChange={(e) => {
                    const next = [...materials];
                    next[idx] = { ...next[idx], quantity: Number(e.target.value) };
                    setMaterials(next);
                  }}
                  className="col-span-2 rounded-lg border border-[#E6DDD0] px-2 py-1 text-right"
                />
                <input
                  type="number"
                  value={m.rate}
                  onChange={(e) => {
                    const next = [...materials];
                    next[idx] = { ...next[idx], rate: Number(e.target.value) };
                    setMaterials(next);
                  }}
                  className="col-span-2 rounded-lg border border-[#E6DDD0] px-2 py-1 text-right"
                />
                <span className="col-span-2 text-right font-bold">₹{Math.round(m.quantity * m.rate)}</span>
              </div>
            ))}

            <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-base font-extrabold text-emerald-700">
              <span>Grand Total</span>
              <span>₹{grandTotal}</span>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-5 flex flex-wrap justify-end gap-2.5 no-print">
          <button
            type="button"
            onClick={handleCopySummary}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DDD0] px-4 py-2.5 text-xs font-bold text-[#171C34] hover:bg-slate-50"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Copied Summary!' : 'Copy Shareable Summary'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DDD0] px-4 py-2.5 text-xs font-bold text-[#171C34] hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" /> Print
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-5 py-2.5 text-xs font-bold text-white shadow-warm hover:bg-orange-700"
          >
            <Download className="h-4 w-4" />
            {saving ? 'Preparing...' : 'Download English PDF'}
          </button>
        </div>
      </div>
    </div>
  );
};
