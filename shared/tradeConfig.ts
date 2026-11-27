import type { ModuleId, SupportedLanguage, TradeType, UserRole } from './types';

export const SUPPORTED_LANGUAGES: Array<{
  id: SupportedLanguage;
  nativeLabel: string;
  bcp47: string;
  sampleGreeting: string;
}> = [
  { id: 'Hinglish', nativeLabel: 'Hinglish (Mix)', bcp47: 'hi-IN', sampleGreeting: 'Namaste! Bolkar apna kaam aasan banayein.' },
  { id: 'Hindi', nativeLabel: 'हिन्दी (Hindi)', bcp47: 'hi-IN', sampleGreeting: 'नमस्ते! बोलकर बिल, खाता और स्टॉक संभालें।' },
  { id: 'English', nativeLabel: 'English (India)', bcp47: 'en-IN', sampleGreeting: 'Welcome! Manage billing, stock & invoices hands-free.' },
  { id: 'Marathi', nativeLabel: 'मराठी (Marathi)', bcp47: 'mr-IN', sampleGreeting: 'नमस्कार! बोलून बिल, उधार आणि काम नोंदवा.' },
  { id: 'Tamil', nativeLabel: 'தமிழ் (Tamil)', bcp47: 'ta-IN', sampleGreeting: 'வணக்கம்! பேசி பில் மற்றும் கணக்கு எழுதுங்கள்.' },
  { id: 'Telugu', nativeLabel: 'తెలుగు (Telugu)', bcp47: 'te-IN', sampleGreeting: 'నమస్కారం! మాటలతో బిల్లు మరియు ఖాతా రాయండి.' },
  { id: 'Bengali', nativeLabel: 'বাংলা (Bengali)', bcp47: 'bn-IN', sampleGreeting: 'নমস্কার! মুখে বলেই বিল ও খাতা তৈরি করুন।' },
  { id: 'Gujarati', nativeLabel: 'ગુજરાતી (Gujarati)', bcp47: 'gu-IN', sampleGreeting: 'નમસ્તે! બોલીને બિલ, ખાતાવહી અને સ્ટોક સંભાળો.' },
];

export const ROLE_META: Record<
  UserRole,
  {
    label: string;
    subtitle: string;
    defaultModules: ModuleId[];
    defaultTrades: TradeType[];
  }
> = {
  shopkeeper: {
    label: 'Shopkeeper',
    subtitle: 'Retail counter billing, daily udhaar khatabook & stock alerts',
    defaultModules: ['billing', 'khatabook', 'inventory', 'calculator', 'analytics'],
    defaultTrades: ['Kirana', 'Hardware', 'Medical', 'Electronics', 'Garments'],
  },
  wholesaler: {
    label: 'Wholesaler',
    subtitle: 'Bulk orders, party-wise credit ledgers, stock & margin tracking',
    defaultModules: ['billing', 'khatabook', 'inventory', 'calculator', 'analytics', 'pdf_invoicing'],
    defaultTrades: ['Kirana', 'Hardware', 'Medical', 'Electronics', 'Garments'],
  },
  field_worker: {
    label: 'Field Worker',
    subtitle: 'Site material requests, job logs & English PDF invoices',
    defaultModules: ['site_logs', 'pdf_invoicing', 'calculator'],
    defaultTrades: ['AC Mechanic', 'Electrician', 'Plumber', 'Carpenter', 'Painter'],
  },
};

export const ALL_TRADES: TradeType[] = [
  'Kirana',
  'Hardware',
  'Medical',
  'Electronics',
  'Garments',
  'Electrician',
  'Plumber',
  'AC Mechanic',
  'Carpenter',
  'Painter',
  'General',
];

export const ALL_MODULES: Array<{ id: ModuleId; label: string; description: string }> = [
  { id: 'billing', label: 'Voice Billing', description: 'Generate itemised bills and receipts by speaking' },
  { id: 'khatabook', label: 'Digital Khatabook', description: 'Track customer udhaar, payments received & expenses' },
  { id: 'inventory', label: 'Voice Inventory', description: 'Add stock, auto-deduct on sales & low-stock alerts' },
  { id: 'calculator', label: 'Voice Calculator', description: 'Speak quick calculations and push directly to bill or khata' },
  { id: 'analytics', label: 'Date-Wise Analytics', description: 'Daily sales, profit/loss & item-level movement logs' },
  { id: 'site_logs', label: 'Site & Material Tracker', description: 'Manage job sites and Needed / To Order / Purchased checklists' },
  { id: 'pdf_invoicing', label: 'English PDF Invoices', description: 'Convert regional job notes into clean English PDF invoices' },
];

export interface VoiceSuggestion {
  label: string;
  command: string;
  intentHint: string;
}

export function getTradeSuggestions(role: UserRole, trade: TradeType): VoiceSuggestion[] {
  if (role === 'field_worker') {
    const byTrade: Partial<Record<TradeType, VoiceSuggestion[]>> = {
      'AC Mechanic': [
        {
          label: 'Log AC site materials',
          command: 'Andheri site pe 2 copper pipes aur 1 capacitor kal mangwana hai.',
          intentHint: 'Site Material Tracker',
        },
        {
          label: 'Generate English job invoice',
          command: 'Andheri West site pe Rajesh Sharma ka split AC capacitor badla aur gas top up kiya, labour 850 rupaye, 1 capacitor 450 ka.',
          intentHint: 'English PDF Invoice',
        },
        {
          label: 'Hindi / Marathi material order',
          command: 'Bandra site sathi 3 meter drain pipe ani 1 bracket aaj order karaycha aahe.',
          intentHint: 'Site Material Tracker',
        },
        {
          label: 'Quick job calculation',
          command: '850 plus 450 plus 1200 kitna hua?',
          intentHint: 'Voice Calculator',
        },
      ],
      Electrician: [
        {
          label: 'Site wiring request',
          command: 'Powai site pe 4 coil wire aur 6 MCB switch kal mangwana hai.',
          intentHint: 'Site Material Tracker',
        },
        {
          label: 'Create English invoice',
          command: 'Bandra site pe main board MCB replacement aur earthing check kiya, customer Amit Patel, labour 700, 2 MCB 350 each.',
          intentHint: 'English PDF Invoice',
        },
        {
          label: 'Calculate wire cost',
          command: '4 guna 1150 plus 700 kitna hua?',
          intentHint: 'Voice Calculator',
        },
      ],
      Plumber: [
        {
          label: 'Log plumbing materials',
          command: 'Dadar site pe 5 CPVC pipe aur 3 brass tap kal mangwana hai.',
          intentHint: 'Site Material Tracker',
        },
        {
          label: 'Create plumbing invoice',
          command: 'Dadar site pe bathroom mixer tap fitting aur pipeline leakage repair kiya, customer Meena Joshi, labour 600, 2 valve 250 each.',
          intentHint: 'English PDF Invoice',
        },
      ],
    };

    return (
      byTrade[trade] ?? [
        {
          label: 'Request site materials',
          command: 'Andheri site pe 2 copper pipes aur 1 capacitor kal mangwana hai.',
          intentHint: 'Site Material Tracker',
        },
        {
          label: 'Generate English invoice',
          command: `Andheri site pe ${trade} ka repair aur installation kaam complete kiya, customer Suresh Verma, labour 900 rupaye.`,
          intentHint: 'English PDF Invoice',
        },
        {
          label: 'Calculate job total',
          command: '900 plus 450 plus 250 kitna hua?',
          intentHint: 'Voice Calculator',
        },
      ]
    );
  }

  // Shopkeeper / Wholesaler suggestions
  const byRetailTrade: Partial<Record<TradeType, VoiceSuggestion[]>> = {
    Kirana: [
      {
        label: 'Bill + Udhaar combo',
        command: '2 kilo aata, 250 gram jeera, Rameshwar ke udhaar mein 140 rupaye likh do.',
        intentHint: 'Smart Billing + Khata',
      },
      {
        label: 'Cash sale billing',
        command: '5 kilo chawal aur 2 litre tel ka cash bill banao.',
        intentHint: 'Voice Billing',
      },
      {
        label: 'Record payment received',
        command: 'Rameshwar se 500 rupaye payment mila UPI se.',
        intentHint: 'Digital Khatabook',
      },
      {
        label: 'Add inventory stock',
        command: 'Stock mein 20 kilo chini add karo 44 rupaye rate pe.',
        intentHint: 'Voice Inventory',
      },
      {
        label: 'Voice calculation',
        command: '18 guna 45 plus 120 kitna hua?',
        intentHint: 'Voice Calculator',
      },
    ],
    Hardware: [
      {
        label: 'Hardware bill & udhaar',
        command: '4 bag cement aur 2 kilo keel, Mahesh ke udhaar mein 1680 rupaye likh do.',
        intentHint: 'Smart Billing + Khata',
      },
      {
        label: 'Add stock',
        command: 'Stock mein 30 meter wire add karo 45 rupaye rate pe.',
        intentHint: 'Voice Inventory',
      },
      {
        label: 'Check stock',
        command: 'Cement kitna stock bacha hai?',
        intentHint: 'Inventory Search',
      },
    ],
    Medical: [
      {
        label: 'Pharmacy billing',
        command: '2 strip paracetamol aur 1 bottle cough syrup ka cash bill banao.',
        intentHint: 'Voice Billing',
      },
      {
        label: 'Add medicine stock',
        command: 'Stock mein 50 strip paracetamol add karo 25 rupaye rate pe.',
        intentHint: 'Voice Inventory',
      },
    ],
  };

  return (
    byRetailTrade[trade] ?? [
      {
        label: 'Bill + Udhaar combo',
        command: '2 kilo aata, 250 gram jeera, Rameshwar ke udhaar mein 140 rupaye likh do.',
        intentHint: 'Smart Billing + Khata',
      },
      {
        label: 'Receive khata payment',
        command: 'Rameshwar se 500 rupaye jama karo cash mein.',
        intentHint: 'Digital Khatabook',
      },
      {
        label: 'Add stock item',
        command: 'Stock mein 10 piece wire add karo 120 rupaye rate pe.',
        intentHint: 'Voice Inventory',
      },
      {
        label: 'Spoken calculation',
        command: '250 guna 12 plus 300 kitna hua?',
        intentHint: 'Voice Calculator',
      },
    ]
  );
}
