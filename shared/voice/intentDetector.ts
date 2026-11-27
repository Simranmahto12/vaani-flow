import type { UserRole, VoiceIntentType } from '../types';

export interface IntentResult {
  intent: VoiceIntentType;
  confidence: number;
  reason: string;
}

export function detectIntent(
  rawText: string,
  normalizedText: string,
  role: UserRole,
): IntentResult {
  const text = `${rawText} ${normalizedText}`.toLowerCase();

  const hasMath =
    /(\d+\s*(?:\+|\-|\*|\/|x|into|guna|plus|minus|divide|multiplied by)\s*\d+)/i.test(text) ||
    /\b(kitna hua|calculate|hisaab|hisab|total batao)\b/i.test(text);

  const hasQuantityItem =
    /(\d+(?:\.\d+)?|\bek\b|\bdo\b|\bteen\b|\bchar\b|\bpaanch\b|\baadha\b|\bdedh\b)\s*(kg|kilo|g|gram|gm|l|litre|liter|ltr|pkt|packet|pcs|piece|nag|box|peti|bag|bori|m|meter|ft|foot|bottle|strip|patta|coil|pipe|pipes|tap|valve|capacitor|capacitors|mcb|switch|bracket)\b/i.test(
      text,
    );

  const hasSiteWord = /\b(site|mangwana|order|needed|required|chahiye|bhejo|deliver|procurement)\b/i.test(text);
  const hasFieldJobWord =
    /\b(repair|replaced|badla|fitting|service|installation|top up|top-up|gas|leakage|labour|majdoori|invoice|kaam complete|work completed|customer)\b/i.test(
      text,
    );
  const hasStockAddWord = /\b(stock mein|add karo|inventory|new stock|nava stock|received stock|stock add)\b/i.test(
    text,
  );
  const hasStockSearchWord = /\b(kitna stock|check stock|stock bacha|available hai|search stock|how much stock)\b/i.test(
    text,
  );
  const hasPaymentReceivedWord = /\b(payment mila|jama karo|jama|received|vasooli|vasuli|paid back|wapas diya)\b/i.test(
    text,
  );
  const hasExpenseWord = /\b(kharcha|expense|rent|kiraya|bijli bill|electricity bill|tea expense)\b/i.test(text);
  const hasUdhaarWord = /\b(udhaar|udhar|khata|khate|credit|baki|baaki|likh do|likho)\b/i.test(text);
  const hasBillWord = /\b(bill|becha|bech diya|sold|cash|upi)\b/i.test(text);

  // 1. Field worker intents take priority when role is field_worker or explicit site/job keywords exist
  if (hasFieldJobWord && (role === 'field_worker' || /\b(labour|majdoori|invoice|repair|service|badla)\b/i.test(text))) {
    return {
      intent: 'FIELD_JOB_INVOICE',
      confidence: 0.93,
      reason: 'Detected field service work description, customer or labour details for English invoicing.',
    };
  }

  if (hasSiteWord && (role === 'field_worker' || /\bsite\b/i.test(text))) {
    return {
      intent: 'SITE_MATERIAL',
      confidence: 0.93,
      reason: 'Detected job site reference and material procurement request.',
    };
  }

  // 2. Inventory search / add
  if (hasStockSearchWord) {
    return {
      intent: 'INVENTORY_SEARCH',
      confidence: 0.9,
      reason: 'Detected stock availability query.',
    };
  }

  if (hasStockAddWord) {
    return {
      intent: 'INVENTORY_ADD',
      confidence: 0.91,
      reason: 'Detected request to add or restock inventory items.',
    };
  }

  // 3. Calculation (only when not primarily a bill/site order)
  if (hasMath && !hasQuantityItem && !hasUdhaarWord && !hasBillWord) {
    return {
      intent: 'CALCULATION',
      confidence: 0.9,
      reason: 'Detected arithmetic expression or spoken calculation request.',
    };
  }

  // 4. Billing + optional Khata combo (e.g. "2 kilo aata, 250 gram jeera, Rameshwar ke udhaar mein 140 rupaye likh do")
  if (hasQuantityItem && (hasBillWord || hasUdhaarWord || !hasPaymentReceivedWord)) {
    return {
      intent: 'CREATE_BILL',
      confidence: hasUdhaarWord ? 0.95 : 0.89,
      reason: hasUdhaarWord
        ? 'Detected itemised products with customer credit (udhaar) assignment.'
        : 'Detected itemised product quantities for billing.',
    };
  }

  // 5. Pure Khata / Payment / Expense entry
  if (hasPaymentReceivedWord || hasUdhaarWord || hasExpenseWord) {
    return {
      intent: 'KHATA_ENTRY',
      confidence: 0.9,
      reason: hasPaymentReceivedWord
        ? 'Detected customer payment received for Khatabook.'
        : hasExpenseWord
          ? 'Detected business expense entry for Khatabook.'
          : 'Detected customer credit (udhaar) entry for Khatabook.',
    };
  }

  if (hasMath) {
    return {
      intent: 'CALCULATION',
      confidence: 0.82,
      reason: 'Detected numeric calculation.',
    };
  }

  return {
    intent: 'UNKNOWN',
    confidence: 0.35,
    reason: 'Could not confidently classify command. You can choose an action or edit manually.',
  };
}
