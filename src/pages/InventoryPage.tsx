import { useCallback, useEffect, useState } from 'react';
import { Package, Plus, Search } from 'lucide-react';
import type { InventoryItem } from '../../shared/types';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';
import VoiceCommandBar from '../components/VoiceCommandBar';
import { VoiceInput } from '../components/VoiceInput';
import ProductScanner from '../components/ProductScanner';
import { UI_TEXT } from '../i18n/translations';

interface CatalogHit {
  name: string;
  brand: string;
  category: string;
  packSizeG: string;
  priceInr: number;
}

export default function InventoryPage() {
  const { user, voiceLang, uiLang } = useAuth();
  const t = UI_TEXT[uiLang];

  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [name, setName] = useState('');
  const [stock, setStock] = useState('');
  const [unit, setUnit] = useState('kg');
  const [price, setPrice] = useState('');
  const [catalogQuery, setCatalogQuery] = useState('');
  const [catalogHits, setCatalogHits] = useState<CatalogHit[]>([]);

  async function handleCatalogSearch(q: string) {
    setCatalogQuery(q);
    if (!q.trim()) {
      setCatalogHits([]);
      return;
    }
    const res = await apiFetch<{ items: CatalogHit[] }>(`/api/catalog?q=${encodeURIComponent(q)}`);
    setCatalogHits(res.items.slice(0, 6));
  }

  async function quickAddFromCatalog(hit: CatalogHit) {
    await apiFetch('/api/inventory', {
      method: 'POST',
      body: JSON.stringify({
        name: hit.name,
        stock: 20,
        unit: 'pcs',
        sellPrice: hit.priceInr,
        costPrice: Math.round(hit.priceInr * 0.85),
      }),
    });
    setCatalogQuery('');
    setCatalogHits([]);
    loadInventory();
  }

  const loadInventory = useCallback(async () => {
    const res = await apiFetch<{ items: InventoryItem[] }>('/api/inventory');
    setInventory(res.items);
  }, []);

  useEffect(() => {
    loadInventory();
    const handler = () => loadInventory();
    window.addEventListener('vaani:data-updated', handler);
    return () => window.removeEventListener('vaani:data-updated', handler);
  }, [loadInventory]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    await apiFetch('/api/inventory', {
      method: 'POST',
      body: JSON.stringify({
        name,
        stock: Number(stock) || 0,
        unit,
        sellPrice: Number(price) || 0,
        costPrice: Math.round((Number(price) || 0) * 0.8),
      }),
    });
    setName('');
    setStock('');
    setPrice('');
    loadInventory();
  }

  if (!user) return null;

  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      <Navbar />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        <h1 className="text-2xl font-extrabold text-slate-900">{t.inventory}</h1>

        <VoiceCommandBar role={user.role} language={voiceLang} onExecuted={() => loadInventory()} />

        <ProductScanner
          actionLabel="Add Stock"
          onAddItem={async (item) => {
            await apiFetch('/api/inventory', {
              method: 'POST',
              body: JSON.stringify({
                name: item.name,
                stock: 20,
                unit: 'pcs',
                sellPrice: item.priceInr,
                costPrice: Math.round(item.priceInr * 0.85),
              }),
            });
            loadInventory();
          }}
        />

        {/* Search Trained Indian Grocery Catalog (845 Items) */}
        <div className="rounded-2xl border border-blue-200 bg-white p-5 shadow-sm">
          <h2 className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-900">
            <Search className="h-4 w-4 text-blue-600" /> Quick-Add from Indian Grocery Catalog (4,512 Products)
          </h2>
          <VoiceInput
            type="text"
            placeholder="Speak or search: Hide & Seek, Dark Fantasy, Good Day, Maggi..."
            value={catalogQuery}
            onChange={(e) => handleCatalogSearch(e.target.value)}
            onVoiceValue={(v) => handleCatalogSearch(v)}
          />
          {catalogHits.length > 0 && (
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {catalogHits.map((hit, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-900">{hit.name}</div>
                    <div className="text-slate-500">
                      {hit.brand} • {hit.category} • MRP ₹{hit.priceInr}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => quickAddFromCatalog(hit)}
                    className="rounded-lg bg-blue-600 px-2.5 py-1 font-bold text-white hover:bg-blue-700"
                  >
                    + Add
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <form onSubmit={handleAdd} className="mb-5 grid gap-3 sm:grid-cols-5">
            <div className="sm:col-span-2">
              <VoiceInput
                type="text"
                placeholder="Speak item name..."
                value={name}
                onChange={(e) => setName(e.target.value)}
                onVoiceValue={(v) => setName(v)}
              />
            </div>
            <input
              type="number"
              placeholder="Qty"
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="number"
              placeholder="Sell Price (₹)"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              <Plus className="h-4 w-4" /> {t.addItem}
            </button>
          </form>

          <div className="space-y-2.5">
            {inventory.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 text-sm"
              >
                <div className="flex items-center gap-3">
                  <Package className="h-4 w-4 text-blue-600" />
                  <div>
                    <div className="font-bold text-slate-900">{item.name}</div>
                    <div className="text-xs text-slate-500">
                      Sell: ₹{item.sellPrice}/{item.unit} • Cost: ₹{item.costPrice}/{item.unit}
                    </div>
                  </div>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    item.stock <= item.lowStockThreshold
                      ? 'bg-red-100 text-red-700'
                      : 'bg-emerald-100 text-emerald-700'
                  }`}
                >
                  {item.stock} {item.unit}
                </span>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
