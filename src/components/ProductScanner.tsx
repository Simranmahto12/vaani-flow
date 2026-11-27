import { useState } from 'react';
import { Camera, Loader2, Plus } from 'lucide-react';
import { apiFetch } from '../api/client';

export interface ScannedItem {
  detectedLabel: string;
  confidence: number;
  name: string;
  brand?: string;
  priceInr: number;
  gstPercent?: number;
  gstAmount?: number;
  category: string;
}

interface Props {
  actionLabel: string;
  onAddItem: (item: ScannedItem) => Promise<void> | void;
}

export default function ProductScanner({ actionLabel, onAddItem }: Props) {
  const [scanning, setScanning] = useState(false);
  const [engine, setEngine] = useState<string | null>(null);
  const [results, setResults] = useState<ScannedItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanning(true);
    setError(null);
    setResults([]);

    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await apiFetch<{ engine: string; items: ScannedItem[] }>('/api/vision/detect', {
          method: 'POST',
          body: JSON.stringify({ imageBase64: reader.result }),
        });
        setEngine(res.engine);
        setResults(res.items);
        if (res.items.length === 0) {
          setError('No product detected clearly. Try a closer photo.');
        }
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setScanning(false);
      }
    };
    reader.readAsDataURL(file);
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Camera className="h-4 w-4 text-blue-600" /> Scan Product Photo (YOLOv8 + Vision AI)
          </h3>
          <p className="text-xs text-slate-500">
            Upload or snap a grocery item photo to auto-detect name &amp; MRP price.
          </p>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800">
          {scanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
          {scanning ? 'Scanning...' : 'Scan Photo'}
          <input
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileChange}
            className="hidden"
          />
        </label>
      </div>

      {error && <p className="mt-3 text-xs text-amber-700">{error}</p>}

      {results.length > 0 && (
        <div className="mt-4 space-y-2">
          <div className="text-[11px] font-semibold uppercase text-slate-400">
            Detected via {engine}
          </div>
          {results.map((item, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between rounded-xl border border-blue-100 bg-blue-50/60 px-3 py-2 text-xs"
            >
              <div>
                <div className="font-bold text-slate-900">{item.name}</div>
                <div className="text-slate-500">
                  {item.brand ? `${item.brand} • ` : ''}
                  {item.category} • ₹{item.priceInr} + {item.gstPercent ?? 12}% GST (₹
                  {item.gstAmount ?? Math.round(item.priceInr * 0.12 * 100) / 100})
                </div>
              </div>
              <button
                type="button"
                onClick={() => onAddItem(item)}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 font-bold text-white hover:bg-blue-700"
              >
                <Plus className="h-3.5 w-3.5" /> {actionLabel}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
