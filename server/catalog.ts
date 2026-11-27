import fs from 'node:fs';
import path from 'node:path';

export interface CatalogProduct {
  name: string;
  brand: string;
  category: string;
  subCategory: string;
  packSizeG: string;
  priceInr: number;
  gstPercent?: number;
}

let cachedCatalog: CatalogProduct[] | null = null;

export function getGroceryCatalog(): CatalogProduct[] {
  if (cachedCatalog) return cachedCatalog;
  const filePath = path.resolve(process.cwd(), 'server', 'data', 'groceryCatalog.json');
  if (!fs.existsSync(filePath)) {
    cachedCatalog = [];
    return cachedCatalog;
  }
  const raw = fs.readFileSync(filePath, 'utf-8');
  cachedCatalog = JSON.parse(raw) as CatalogProduct[];
  return cachedCatalog;
}

export function searchCatalog(query: string, limit = 15): CatalogProduct[] {
  const catalog = getGroceryCatalog();
  const q = query.trim().toLowerCase();
  if (!q) return catalog.slice(0, limit);

  const tokens = q.split(/\s+/).filter(Boolean);
  const scored: { item: CatalogProduct; score: number }[] = [];

  for (const item of catalog) {
    const haystack = `${item.name} ${item.brand} ${item.category} ${item.subCategory}`.toLowerCase();
    let score = 0;
    for (const tok of tokens) {
      if (haystack.includes(tok)) score += 1;
    }
    if (score > 0) {
      if (item.name.toLowerCase().includes(q)) score += 2;
      scored.push({ item, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.item);
}

export function findBestCatalogMatch(spokenText: string): CatalogProduct | null {
  const cleaned = spokenText
    .toLowerCase()
    .replace(/\b(\d+|packet|packets|pcs|kg|kilo|gram|g|aur|and|ke|ka|ki|udhaar|mein|daal|do)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleaned.length < 2) return null;
  const matches = searchCatalog(cleaned, 1);
  return matches.length > 0 ? matches[0] : null;
}
