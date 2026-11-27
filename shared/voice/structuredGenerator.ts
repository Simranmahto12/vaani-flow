import type {
  EditableVoiceDraft,
  FieldJobMaterialUsed,
  InventoryItem,
  ParsedBillLine,
  Site,
  UserRole,
  VoiceIntentType,
} from '../types';
import { NUMBER_WORD_MAP, TRADE_GLOSSARY, UNIT_NORMALIZATION } from './translator';

export interface GeneratorContext {
  role: UserRole;
  inventory: InventoryItem[];
  sites: Site[];
  now?: Date;
}

function parseNumberToken(token: string): number | null {
  const lower = token.toLowerCase().trim();
  if (/^\d+(?:\.\d+)?$/.test(lower)) return parseFloat(lower);
  if (lower in NUMBER_WORD_MAP) return NUMBER_WORD_MAP[lower];
  return null;
}

function normalizeUnit(unitRaw: string): string {
  const lower = unitRaw.toLowerCase().trim();
  return UNIT_NORMALIZATION[lower] ?? lower;
}

function matchInventoryItem(term: string, inventory: InventoryItem[]): InventoryItem | null {
  const clean = term.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!clean) return null;

  // 1. Exact or alias match
  for (const item of inventory) {
    const nameLower = item.name.toLowerCase();
    const aliases = item.localAliases
      .toLowerCase()
      .split(',')
      .map((a) => a.trim())
      .filter(Boolean);
    if (nameLower === clean || aliases.includes(clean)) return item;
  }

  // 2. Partial substring / token overlap
  const tokens = clean.split(' ').filter((t) => t.length >= 2);
  let best: { item: InventoryItem; score: number } | null = null;
  for (const item of inventory) {
    const haystack = `${item.name} ${item.localAliases}`.toLowerCase();
    let score = 0;
    for (const tok of tokens) {
      if (haystack.includes(tok)) score += 1;
    }
    if (score > 0 && (!best || score > best.score)) {
      best = { item, score };
    }
  }
  return best?.item ?? null;
}

function toDisplayEnglishName(rawTerm: string): string {
  const clean = rawTerm.trim().replace(/[.,!?]+$/g, '');
  const lower = clean.toLowerCase();
  if (TRADE_GLOSSARY[lower]) return TRADE_GLOSSARY[lower];
  for (const [k, v] of Object.entries(TRADE_GLOSSARY)) {
    if (lower.includes(k)) return v;
  }
  return clean
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function convertUnitRate(basePrice: number, baseUnit: string, requestedUnit: string): { rate: number; effectiveFactor: number } {
  // e.g. inventory stores 1 kg at ₹42/kg, user asks for 250 g -> 0.25 * 42 = ₹10.5 or rate per g
  const b = baseUnit.toLowerCase();
  const r = requestedUnit.toLowerCase();
  if (b === 'kg' && r === 'g') {
    return { rate: Number((basePrice / 1000).toFixed(4)), effectiveFactor: 0.001 };
  }
  if (b === 'l' && r === 'ml') {
    return { rate: Number((basePrice / 1000).toFixed(4)), effectiveFactor: 0.001 };
  }
  return { rate: basePrice, effectiveFactor: 1 };
}

function extractCustomerName(rawText: string): string {
  const patterns = [
    /([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\s+(?:ke\s+udhaar|ke\s+khate|se\s+\d+|ka\s+bill|ko\s+bill|sathi)/i,
    /customer\s+(?:is\s+|name\s+)?([A-Za-z]+(?:\s+[A-Za-z]+)?)/i,
    /\b([A-Za-z]{3,})\s+(?:ke|ko|se)\s+(?:udhaar|udhar|khata|payment|jama)/i,
  ];
  for (const p of patterns) {
    const m = rawText.match(p);
    if (m?.[1]) {
      const candidate = m[1].trim();
      if (!/^(cash|upi|aaj|kal|stock|bill|site|aur|and|the|for)$/i.test(candidate)) {
        return candidate
          .split(/\s+/)
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(' ');
      }
    }
  }
  return '';
}

function extractRupeeAmount(rawText: string): number | null {
  const m =
    rawText.match(/(?:rs\.?|inr|₹)?\s*(\d+(?:\.\d+)?)\s*(?:rupaye|rupaiye|rupees|rs|inr|\/-)/i) ||
    rawText.match(/(?:udhaar|udhar|jama|mila|kharcha|amount|of)\s+(?:mein\s+)?(?:rs\.?|₹)?\s*(\d+(?:\.\d+)?)/i);
  if (m?.[1]) return parseFloat(m[1]);
  return null;
}

function extractQuantityItems(
  rawText: string,
  inventory: InventoryItem[],
): ParsedBillLine[] {
  const numWords = Object.keys(NUMBER_WORD_MAP).join('|');
  const unitWords = Object.keys(UNIT_NORMALIZATION).join('|');
  // Match "<qty> <unit> <item>" (up to comma, "aur", "and", customer phrase, or end)
  const itemRegex = new RegExp(
    `(\\d+(?:\\.\\d+)?|\\b(?:${numWords})\\b)\\s*(${unitWords})\\s+([a-zA-Z\\u0900-\\u097F\\s]{2,35}?)(?=(?:,|\\baur\\b|\\band\\b|\\bani\\b|\\bka\\b|\\bke\\b|\\bkal\\b|\\baaj\\b|\\bparso\\b|\\bmangwana\\b|\\border\\b|\\bchahiye\\b|\\budhaar\\b|\\bbill\\b|\\bfor\\b|\\bat\\b|\\brate\\b|\\beach\\b|$))`,
    'gi',
  );

  const lines: ParsedBillLine[] = [];
  let match: RegExpExecArray | null;
  while ((match = itemRegex.exec(rawText)) !== null) {
    const qty = parseNumberToken(match[1]) ?? 1;
    const unit = normalizeUnit(match[2]);
    const rawItemName = match[3].trim();
    if (!rawItemName || /^(rupaye|rupees|inr|rs)$/i.test(rawItemName)) continue;

    const inv = matchInventoryItem(rawItemName, inventory);
    if (inv) {
      const { rate } = convertUnitRate(inv.sellingPrice, inv.unit, unit);
      const { rate: costRate } = convertUnitRate(inv.costPrice, inv.unit, unit);
      lines.push({
        inventoryId: inv.id,
        itemName: inv.name,
        originalTerm: rawItemName,
        quantity: qty,
        unit,
        rate,
        costRate,
        lineTotal: Math.round(qty * rate * 100) / 100,
        matchedFromCatalog: true,
      });
    } else {
      // Check if an explicit rate follows in text like "350 each" or "at 45"
      const defaultRate = inferFallbackRate(rawItemName);
      lines.push({
        inventoryId: null,
        itemName: toDisplayEnglishName(rawItemName),
        originalTerm: rawItemName,
        quantity: qty,
        unit,
        rate: defaultRate,
        costRate: Math.round(defaultRate * 0.82),
        lineTotal: Math.round(qty * defaultRate * 100) / 100,
        matchedFromCatalog: false,
      });
    }
  }

  // Also capture items written as "1 capacitor" or "2 copper pipes" where unit is implicit item noun
  if (lines.length === 0) {
    const nounRegex = new RegExp(
      `(\\d+(?:\\.\\d+)?|\\b(?:${numWords})\\b)\\s+(copper\\s+pipes?|capacitors?|brackets?|taps?|valves?|switches?|pipes?|sockets?|filters?)`,
      'gi',
    );
    let m2: RegExpExecArray | null;
    while ((m2 = nounRegex.exec(rawText)) !== null) {
      const qty = parseNumberToken(m2[1]) ?? 1;
      const term = m2[2].trim();
      const inv = matchInventoryItem(term, inventory);
      const rate = inv?.sellingPrice ?? inferFallbackRate(term);
      lines.push({
        inventoryId: inv?.id ?? null,
        itemName: inv?.name ?? toDisplayEnglishName(term),
        originalTerm: term,
        quantity: qty,
        unit: 'pcs',
        rate,
        costRate: inv?.costPrice ?? Math.round(rate * 0.8),
        lineTotal: Math.round(qty * rate * 100) / 100,
        matchedFromCatalog: Boolean(inv),
      });
    }
  }

  return lines;
}

function inferFallbackRate(itemName: string): number {
  const lower = itemName.toLowerCase();
  if (lower.includes('aata') || lower.includes('flour')) return 44;
  if (lower.includes('jeera') || lower.includes('cumin')) return 0.36; // if gram-level, or overridden
  if (lower.includes('chawal') || lower.includes('rice')) return 65;
  if (lower.includes('tel') || lower.includes('oil')) return 145;
  if (lower.includes('cheeni') || lower.includes('sugar')) return 46;
  if (lower.includes('copper pipe')) return 450;
  if (lower.includes('capacitor')) return 450;
  if (lower.includes('mcb')) return 350;
  if (lower.includes('cement')) return 385;
  if (lower.includes('wire')) return 1150;
  return 100;
}

function resolveDeliveryDate(rawText: string, now: Date): string {
  const d = new Date(now);
  if (/\b(parso|day after tomorrow)\b/i.test(rawText)) {
    d.setDate(d.getDate() + 2);
  } else if (/\b(kal|tomorrow|udya)\b/i.test(rawText)) {
    d.setDate(d.getDate() + 1);
  }
  return d.toISOString().slice(0, 10);
}

function extractSiteName(rawText: string, sites: Site[]): string {
  for (const s of sites) {
    const firstWord = s.name.split(/\s+/)[0].toLowerCase();
    if (firstWord.length >= 3 && rawText.toLowerCase().includes(firstWord)) {
      return s.name;
    }
  }
  const m = rawText.match(/([A-Za-z][A-Za-z\s]{2,25}?)\s+site\b/i);
  if (m?.[1]) {
    const clean = m[1].trim();
    return `${clean.charAt(0).toUpperCase() + clean.slice(1)} Site`;
  }
  return sites[0]?.name ?? 'Primary Site';
}

function evaluateSafeArithmetic(rawText: string): { expression: string; result: number } | null {
  let expr = rawText
    .toLowerCase()
    .replace(/\b(kitna hua|total|calculate|hisaab|hisab|rupaye|rupees|inr|rs|\?)\b/gi, ' ')
    .replace(/\b(plus|aur|and|jodo)\b/gi, '+')
    .replace(/\b(minus|ghatao|less)\b/gi, '-')
    .replace(/\b(guna|into|multiplied by|times|x)\b/gi, '*')
    .replace(/\b(divide|divided by|bhaag)\b/gi, '/');

  // Keep only digits, decimals, operators, parentheses, spaces
  expr = expr.replace(/[^0-9+\-*/().\s]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!expr || !/\d/.test(expr)) return null;

  // Tokenize and evaluate safely without eval()
  const tokens = expr.match(/\d+(?:\.\d+)?|[+\-*/()]/g);
  if (!tokens || tokens.length === 0) return null;

  try {
    let pos = 0;
    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    const parseExpr = (): number => {
      let val = parseTerm();
      while (peek() === '+' || peek() === '-') {
        const op = consume();
        const right = parseTerm();
        val = op === '+' ? val + right : val - right;
      }
      return val;
    };

    const parseTerm = (): number => {
      let val = parseFactor();
      while (peek() === '*' || peek() === '/') {
        const op = consume();
        const right = parseFactor();
        val = op === '*' ? val * right : right === 0 ? 0 : val / right;
      }
      return val;
    };

    const parseFactor = (): number => {
      const tok = peek();
      if (tok === '(') {
        consume();
        const val = parseExpr();
        if (peek() === ')') consume();
        return val;
      }
      if (tok && /^\d/.test(tok)) {
        consume();
        return parseFloat(tok);
      }
      return 0;
    };

    const result = parseExpr();
    if (!Number.isFinite(result)) return null;
    return {
      expression: tokens.join(' '),
      result: Math.round(result * 100) / 100,
    };
  } catch {
    return null;
  }
}

export function generateStructuredDraft(
  intent: VoiceIntentType,
  rawText: string,
  translatedEnglish: string,
  context: GeneratorContext,
): { draft: EditableVoiceDraft; warnings: string[] } {
  const warnings: string[] = [];
  const now = context.now ?? new Date();

  if (intent === 'CREATE_BILL') {
    const items = extractQuantityItems(rawText, context.inventory);
    const customerName = extractCustomerName(rawText);
    const explicitUdhaar = extractRupeeAmount(rawText);
    const hasUdhaar = /\b(udhaar|udhar|khata|khate|credit)\b/i.test(rawText);
    const hasUpi = /\bupi\b|\bgpay\b|\bphonepe\b|\bpaytm\b/i.test(rawText);

    const computedSum = items.reduce((s, i) => s + i.lineTotal, 0);
    // If user specified e.g. "2 kilo aata, 250 gram jeera, Rameshwar ke udhaar mein 140 rupaye likh do"
    // and items matched catalog or fallback, ensure totals make sense and let user edit freely.
    const udhaarAmount = hasUdhaar ? explicitUdhaar ?? Math.round(computedSum) : 0;

    if (items.length === 0) {
      warnings.push('No specific item quantities detected — add items below before saving.');
    }

    return {
      draft: {
        bill: {
          customerName,
          paymentMode: hasUdhaar ? 'udhaar' : hasUpi ? 'upi' : 'cash',
          items,
          udhaarAmount,
          note: translatedEnglish,
        },
      },
      warnings,
    };
  }

  if (intent === 'KHATA_ENTRY') {
    const customerName = extractCustomerName(rawText) || 'Walk-in Customer';
    const amount = extractRupeeAmount(rawText) ?? 0;
    const isPayment = /\b(payment mila|jama|received|vasooli|wapas)\b/i.test(rawText);
    const isExpense = /\b(kharcha|expense|rent|kiraya|bijli)\b/i.test(rawText);
    const isUpi = /\bupi\b|\bgpay\b|\bphonepe\b/i.test(rawText);

    if (amount <= 0) {
      warnings.push('Could not detect exact rupee amount — please enter the amount below.');
    }

    return {
      draft: {
        khata: {
          customerName: isExpense ? 'Shop Expense' : customerName,
          entryType: isPayment ? 'payment_received' : isExpense ? 'expense' : 'udhaar',
          amount,
          paymentMode: isUpi ? 'upi' : isPayment || isExpense ? 'cash' : 'udhaar',
          note: translatedEnglish,
        },
      },
      warnings,
    };
  }

  if (intent === 'CALCULATION') {
    const calc = evaluateSafeArithmetic(rawText);
    if (!calc) {
      warnings.push('Could not evaluate expression — edit expression or amount manually.');
    }
    return {
      draft: {
        calculation: {
          expression: calc?.expression ?? rawText,
          result: calc?.result ?? 0,
          summary: calc ? `${calc.expression} = ₹${calc.result}` : 'Manual calculation needed',
          suggestedItemName: 'Calculated Sale / Service',
        },
      },
      warnings,
    };
  }

  if (intent === 'INVENTORY_ADD' || intent === 'INVENTORY_SEARCH') {
    const items = extractQuantityItems(rawText, context.inventory);
    const first = items[0];
    const rateMatch = rawText.match(/(\d+(?:\.\d+)?)\s*(?:rupaye|rupees|rs|inr)?\s*(?:rate|price|mein|per)/i);
    const spokenRate = rateMatch?.[1] ? parseFloat(rateMatch[1]) : first?.rate ?? 50;

    // For search, look up matching items from inventory
    const searchQuery = rawText
      .replace(/\b(kitna|stock|bacha|hai|check|search|available|how|much|in)\b/gi, ' ')
      .trim();
    const matchedItems = context.inventory.filter(
      (i) =>
        i.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        i.localAliases.toLowerCase().includes(searchQuery.toLowerCase()),
    );

    return {
      draft: {
        inventory: {
          action: intent === 'INVENTORY_SEARCH' ? 'search' : 'add',
          itemName: first?.itemName ?? toDisplayEnglishName(searchQuery || 'New Product'),
          quantity: first?.quantity ?? 10,
          unit: first?.unit ?? 'pcs',
          sellingPrice: spokenRate,
          costPrice: Math.round(spokenRate * 0.82),
          lowStockThreshold: 5,
          matchedItems,
        },
      },
      warnings,
    };
  }

  if (intent === 'SITE_MATERIAL') {
    const siteName = extractSiteName(rawText, context.sites);
    const deliveryDate = resolveDeliveryDate(rawText, now);
    const parsedItems = extractQuantityItems(rawText, context.inventory);
    const isPurchased = /\b(purchased|khareed liya|done|aa gaya)\b/i.test(rawText);
    const isToOrder = /\b(order|mangwana|bhejo)\b/i.test(rawText);

    if (parsedItems.length === 0) {
      warnings.push('No specific material quantities parsed — please add material rows below.');
    }

    return {
      draft: {
        siteMaterial: {
          siteName,
          deliveryDate,
          status: isPurchased ? 'Purchased' : isToOrder ? 'To Order' : 'Needed',
          items: parsedItems.map((i) => ({
            materialName: i.itemName,
            quantity: i.quantity,
            unit: i.unit,
            estimatedCost: i.lineTotal || i.quantity * 250,
          })),
        },
      },
      warnings,
    };
  }

  if (intent === 'FIELD_JOB_INVOICE') {
    const siteName = extractSiteName(rawText, context.sites);
    const matchedSite = context.sites.find((s) => s.name.toLowerCase() === siteName.toLowerCase());
    const customerName = extractCustomerName(rawText) || matchedSite?.clientName || 'Site Client';

    // Extract labour charge
    const labourMatch = rawText.match(/(?:labour|majdoori|service charge|charge)\s*(?:rs\.?|₹)?\s*(\d+(?:\.\d+)?)/i);
    const labourCharge = labourMatch?.[1] ? parseFloat(labourMatch[1]) : 500;

    // Extract materials used (e.g. "1 capacitor 450 ka" or "2 MCB 350 each")
    const materials: FieldJobMaterialUsed[] = [];
    const matRegex = /(\d+(?:\.\d+)?)\s+([a-zA-Z\s]{2,24}?)\s+(?:rs\.?|₹)?(\d+(?:\.\d+)?)\s*(?:ka|ke|each|per|rupaye)?/gi;
    let mm: RegExpExecArray | null;
    while ((mm = matRegex.exec(rawText)) !== null) {
      const name = mm[2].trim();
      if (/^(labour|majdoori|charge)$/i.test(name)) continue;
      const qty = parseFloat(mm[1]);
      const rate = parseFloat(mm[3]);
      materials.push({
        name: toDisplayEnglishName(name),
        quantity: qty,
        unit: 'pcs',
        rate,
        total: Math.round(qty * rate),
      });
    }

    // Build crisp English job description
    const englishDescription = buildProfessionalEnglishJobSummary(translatedEnglish);

    return {
      draft: {
        fieldJob: {
          siteName,
          customerName,
          customerPhone: matchedSite?.clientPhone ?? '',
          siteAddress: matchedSite?.address ?? siteName,
          originalDescription: rawText,
          englishDescription,
          labourCharge,
          materials,
        },
      },
      warnings,
    };
  }

  warnings.push('Try speaking an itemised bill, udhaar entry, calculation, or site material request.');
  return { draft: {}, warnings };
}

function buildProfessionalEnglishJobSummary(translatedText: string): string {
  // Strip customer/labour/price fragments to leave a crisp service work summary
  let summary = translatedText
    .replace(/\b(labour|majdoori|inr|rupaye|rupaiye|rupees)\b[^,.]*/gi, '')
    .replace(/\bcustomer\s+[a-z\s]+/gi, '')
    .replace(/\s+/g, ' ')
    .replace(/^[,.\s]+|[,.\s]+$/g, '')
    .trim();

  if (!summary) return 'On-site inspection, repair & servicing completed.';
  return summary.charAt(0).toUpperCase() + summary.slice(1);
}
