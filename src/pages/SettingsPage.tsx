import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, Database, Download, Save } from 'lucide-react';
import { ALL_MODULES, ALL_TRADES, ROLE_META, SUPPORTED_LANGUAGES } from '../../shared/tradeConfig';
import type { ModuleId, SupportedLanguage, TradeType, UserRole } from '../../shared/types';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';

export const SettingsPage: React.FC = () => {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();

  const [role, setRole] = useState<UserRole>(user?.role ?? 'shopkeeper');
  const [trade, setTrade] = useState<TradeType>(user?.trade ?? 'Kirana');
  const [language, setLanguage] = useState<SupportedLanguage>(user?.language ?? 'Hinglish');
  const [modules, setModules] = useState<ModuleId[]>(user?.modules ?? ROLE_META.shopkeeper.defaultModules);
  const [businessName, setBusinessName] = useState(user?.businessName ?? '');
  const [businessPhone, setBusinessPhone] = useState(user?.businessPhone ?? '');
  const [businessAddress, setBusinessAddress] = useState(user?.businessAddress ?? '');
  const [gstin, setGstin] = useState(user?.gstin ?? '');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const handleRoleChange = (nextRole: UserRole) => {
    setRole(nextRole);
    setModules(ROLE_META[nextRole].defaultModules);
  };

  const toggleModule = (id: ModuleId) => {
    setModules((prev) => (prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg('');
    try {
      const { user: updated } = await api.updateProfile({
        role,
        trade,
        language,
        modules,
        businessName,
        businessPhone,
        businessAddress,
        gstin,
        onboardingCompleted: true,
      });
      setUser(updated);
      setStatusMsg('Settings saved! Your dashboard adapts immediately.');
    } finally {
      setSaving(false);
    }
  };

  const handleBackup = async () => {
    const res = await api.createBackup();
    setStatusMsg(`Database backup created: ${res.filename}`);
  };

  return (
    <div className="min-h-screen bg-[#FFFBF5] px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between">
          <Link to="/dashboard" className="inline-flex items-center gap-2 text-sm font-bold text-[#31395E] hover:text-orange-600">
            <ArrowLeft className="h-4 w-4" /> Back to Dashboard
          </Link>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleBackup}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#EDE6DC] bg-white px-3.5 py-2 text-xs font-bold text-[#171C34] hover:border-orange-400"
            >
              <Database className="h-3.5 w-3.5 text-orange-600" /> Backup DB
            </button>
            <a
              href="/api/export"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#EDE6DC] bg-white px-3.5 py-2 text-xs font-bold text-[#171C34] hover:border-orange-400"
            >
              <Download className="h-3.5 w-3.5 text-emerald-600" /> Export JSON
            </a>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-6 rounded-3xl border border-[#EDE6DC] bg-white p-6 shadow-card sm:p-8">
          <div>
            <h1 className="text-2xl font-extrabold text-[#171C34]">Workspace & Business Settings</h1>
            <p className="text-xs text-[#646D8A]">
              Update your role, trade, language, active modules, and invoice business profile.
            </p>
          </div>

          {statusMsg && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800">
              {statusMsg}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="text-xs font-bold text-[#31395E]">Role</label>
              <select
                value={role}
                onChange={(e) => handleRoleChange(e.target.value as UserRole)}
                className="mt-1 w-full rounded-xl border border-[#E6DDD0] bg-[#FFFBF5] px-3 py-2.5 text-sm font-semibold"
              >
                <option value="shopkeeper">Shopkeeper</option>
                <option value="wholesaler">Wholesaler</option>
                <option value="field_worker">Field Worker</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-[#31395E]">Trade</label>
              <select
                value={trade}
                onChange={(e) => setTrade(e.target.value as TradeType)}
                className="mt-1 w-full rounded-xl border border-[#E6DDD0] bg-[#FFFBF5] px-3 py-2.5 text-sm font-semibold"
              >
                {ALL_TRADES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-[#31395E]">Preferred Language</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
                className="mt-1 w-full rounded-xl border border-[#E6DDD0] bg-[#FFFBF5] px-3 py-2.5 text-sm font-semibold"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.nativeLabel}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-[#31395E]">Enabled Modules</label>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {ALL_MODULES.map((m) => {
                const enabled = modules.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggleModule(m.id)}
                    className={`flex items-center gap-2.5 rounded-xl border p-3 text-left text-xs ${
                      enabled ? 'border-emerald-500 bg-emerald-50/60' : 'border-[#EDE6DC] opacity-70'
                    }`}
                  >
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded ${
                        enabled ? 'bg-emerald-600 text-white' : 'border border-slate-300'
                      }`}
                    >
                      {enabled && <Check className="h-3 w-3" />}
                    </span>
                    <span className="font-bold text-[#171C34]">{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-xs font-bold text-[#31395E]">Business Name (for Invoices)</label>
              <input
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E6DDD0] bg-[#FFFBF5] px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-[#31395E]">Business Contact Phone</label>
              <input
                value={businessPhone}
                onChange={(e) => setBusinessPhone(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E6DDD0] bg-[#FFFBF5] px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-[#31395E]">GSTIN (optional)</label>
              <input
                value={gstin}
                onChange={(e) => setGstin(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E6DDD0] bg-[#FFFBF5] px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-[#31395E]">Business Address</label>
              <input
                value={businessAddress}
                onChange={(e) => setBusinessAddress(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E6DDD0] bg-[#FFFBF5] px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="rounded-xl border border-[#EDE6DC] px-4 py-2.5 text-xs font-bold text-[#31395E]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-6 py-2.5 text-xs font-bold text-white shadow-warm hover:bg-orange-700"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
