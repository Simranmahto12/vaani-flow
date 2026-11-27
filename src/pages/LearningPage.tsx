import { useCallback, useEffect, useState } from 'react';
import type { StaffSop } from '../../shared/types';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';
import StaffLearningPanel from '../components/StaffLearningPanel';
import { UI_TEXT } from '../i18n/translations';

export default function LearningPage() {
  const { user, voiceLang, uiLang } = useAuth();
  const t = UI_TEXT[uiLang];
  const [sops, setSops] = useState<StaffSop[]>([]);

  const loadSops = useCallback(async () => {
    const res = await apiFetch<{ sops: StaffSop[] }>('/api/sops');
    setSops(res.sops);
  }, []);

  useEffect(() => {
    loadSops();
  }, [loadSops]);

  if (!user) return null;

  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      <Navbar />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        <h1 className="text-2xl font-extrabold text-slate-900">{t.learning}</h1>
        <StaffLearningPanel language={voiceLang} sops={sops} onRefresh={loadSops} />
      </main>
    </div>
  );
}
