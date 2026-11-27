import { useCallback, useEffect, useState } from 'react';
import { ClipboardList } from 'lucide-react';
import type { SiteMaterial } from '../../shared/types';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';
import VoiceCommandBar from '../components/VoiceCommandBar';
import { UI_TEXT } from '../i18n/translations';

export default function SitesPage() {
  const { user, voiceLang, uiLang } = useAuth();
  const t = UI_TEXT[uiLang];
  const [materials, setMaterials] = useState<SiteMaterial[]>([]);

  const loadMaterials = useCallback(async () => {
    const res = await apiFetch<{ materials: SiteMaterial[] }>('/api/sites/materials');
    setMaterials(res.materials);
  }, []);

  useEffect(() => {
    loadMaterials();
    const handler = () => loadMaterials();
    window.addEventListener('vaani:data-updated', handler);
    return () => window.removeEventListener('vaani:data-updated', handler);
  }, [loadMaterials]);

  async function cycleStatus(item: SiteMaterial) {
    const next =
      item.status === 'needed' ? 'to_order' : item.status === 'to_order' ? 'done' : 'needed';
    await apiFetch(`/api/sites/materials/${item.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: next }),
    });
    loadMaterials();
  }

  if (!user) return null;
  const uniqueSites = Array.from(new Set(materials.map((m) => m.siteName)));

  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      <Navbar />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-slate-900">
          <ClipboardList className="h-6 w-6 text-blue-600" /> {t.sites}
        </h1>

        <VoiceCommandBar role={user.role} language={voiceLang} onExecuted={() => loadMaterials()} />

        <div className="grid gap-4 md:grid-cols-2">
          {uniqueSites.map((site) => (
            <div key={site} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-3 font-bold text-slate-900">{site}</h2>
              <div className="space-y-2">
                {materials
                  .filter((m) => m.siteName === site)
                  .map((mat) => (
                    <div
                      key={mat.id}
                      className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-slate-800">{mat.itemName}</span>
                        <span className="ml-1.5 text-slate-500">
                          ({mat.qty} {mat.unit})
                        </span>
                        {mat.dueDate && <span className="ml-2 text-blue-600">{mat.dueDate}</span>}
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
      </main>
    </div>
  );
}
