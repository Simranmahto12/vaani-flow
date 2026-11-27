import type { SupportedLanguage } from '../types';

export interface TranslationOutput {
  detectedLanguage: SupportedLanguage;
  normalizedText: string;
  translatedEnglish: string;
  matchedTerms: Array<{ local: string; english: string }>;
}

const SCRIPT_RANGES: Array<{ lang: SupportedLanguage; regex: RegExp }> = [
  { lang: 'Tamil', regex: /[\u0B80-\u0BFF]/ },
  { lang: 'Telugu', regex: /[\u0C00-\u0C7F]/ },
  { lang: 'Bengali', regex: /[\u0980-\u09FF]/ },
  { lang: 'Gujarati', regex: /[\u0A80-\u0AFF]/ },
  { lang: 'Hindi', regex: /[\u0900-\u097F]/ },
];

const MARATHI_MARKERS = /\b(aahe|ahe|ani|sathi|kela|ghetla|dya|udhari|karaycha|don|pach|madhe|majhya|udya)\b/i;
const HINDI_HINGLISH_MARKERS =
  /\b(aur|ke|ka|ki|ko|mein|me|se|likh|likho|banao|karo|hua|kitna|rupaye|rupaiye|udhaar|udhar|khata|aata|jeera|chawal|mangwana|chahiye|bhejo|kal|aaj|parso|pe|par|guna|jama|mila|becha|kharcha|badla|kiya|bacha)\b/i;

export const NUMBER_WORD_MAP: Record<string, number> = {
  ek: 1,
  one: 1,
  onnu: 1,
  okati: 1,
  ekta: 1,
  do: 2,
  two: 2,
  don: 2,
  rendu: 2,
  dui: 2,
  be: 2,
  teen: 3,
  three: 3,
  moonu: 3,
  moodu: 3,
  tin: 3,
  tran: 3,
  char: 4,
  chaar: 4,
  four: 4,
  naalu: 4,
  naalugu: 4,
  paanch: 5,
  panch: 5,
  five: 5,
  anju: 5,
  aidu: 5,
  chhe: 6,
  che: 6,
  six: 6,
  saat: 7,
  seven: 7,
  aath: 8,
  eight: 8,
  nau: 9,
  nine: 9,
  das: 10,
  ten: 10,
  baara: 12,
  barah: 12,
  pandrah: 15,
  bees: 20,
  pachees: 25,
  tees: 30,
  chalis: 40,
  pachaas: 50,
  sau: 100,
  hazaar: 1000,
  hazar: 1000,
  aadha: 0.5,
  adha: 0.5,
  half: 0.5,
  dedh: 1.5,
  dhai: 2.5,
  paav: 0.25,
  pav: 0.25,
  // Devanagari numerals & number words
  'एक': 1,
  'दो': 2,
  'दोन': 2,
  'तीन': 3,
  'चार': 4,
  'पांच': 5,
  'पाँच': 5,
  'छह': 6,
  'सात': 7,
  'आठ': 8,
  'नौ': 9,
  'दस': 10,
  'आधा': 0.5,
  'डेढ़': 1.5,
  'ढाई': 2.5,
  // Bengali
  'এক': 1,
  'দুই': 2,
  'তিন': 3,
  'চার': 4,
  'পাঁচ': 5,
  // Tamil
  'ஒன்று': 1,
  'இரண்டு': 2,
  'மூன்று': 3,
  'நான்கு': 4,
  'ஐந்து': 5,
  // Telugu
  'ఒకటి': 1,
  'రెండు': 2,
  'మూడు': 3,
  'నాలుగు': 4,
  'ఐదు': 5,
  // Gujarati
  'એક': 1,
  'બે': 2,
  'ત્રણ': 3,
  'ચાર': 4,
  'પાંચ': 5,
};

export const UNIT_NORMALIZATION: Record<string, string> = {
  kilo: 'kg',
  kilogram: 'kg',
  kilograms: 'kg',
  kg: 'kg',
  kgs: 'kg',
  'किलो': 'kg',
  gram: 'g',
  grams: 'g',
  gm: 'g',
  gms: 'g',
  g: 'g',
  'ग्राम': 'g',
  litre: 'L',
  liter: 'L',
  litres: 'L',
  liters: 'L',
  ltr: 'L',
  l: 'L',
  'लीटर': 'L',
  packet: 'pkt',
  packets: 'pkt',
  pkt: 'pkt',
  piece: 'pcs',
  pieces: 'pcs',
  pcs: 'pcs',
  pc: 'pcs',
  nag: 'pcs',
  unit: 'pcs',
  units: 'pcs',
  box: 'box',
  boxes: 'box',
  peti: 'box',
  bag: 'bag',
  bags: 'bag',
  bori: 'bag',
  sack: 'bag',
  meter: 'm',
  meters: 'm',
  metre: 'm',
  mtr: 'm',
  m: 'm',
  foot: 'ft',
  feet: 'ft',
  ft: 'ft',
  bottle: 'bottle',
  bottles: 'bottle',
  strip: 'strip',
  strips: 'strip',
  patta: 'strip',
  dozen: 'dozen',
  darjan: 'dozen',
  coil: 'coil',
  coils: 'coil',
  roll: 'roll',
  sheet: 'sheet',
  sheets: 'sheet',
  pipe: 'pcs',
  pipes: 'pcs',
};

export const TRADE_GLOSSARY: Record<string, string> = {
  // Kirana & Grocery
  aata: 'Whole Wheat Flour (Aata)',
  atta: 'Whole Wheat Flour (Aata)',
  'आटा': 'Whole Wheat Flour (Aata)',
  jeera: 'Cumin Seeds (Jeera)',
  jira: 'Cumin Seeds (Jeera)',
  'जीरा': 'Cumin Seeds (Jeera)',
  chawal: 'Rice',
  'चावल': 'Rice',
  tandul: 'Rice',
  cheeni: 'Sugar',
  chini: 'Sugar',
  sakkar: 'Sugar',
  'चीनी': 'Sugar',
  tel: 'Cooking Oil',
  oil: 'Cooking Oil',
  'तेल': 'Cooking Oil',
  dal: 'Lentils (Dal)',
  daal: 'Lentils (Dal)',
  toor: 'Toor Dal',
  moong: 'Moong Dal',
  namak: 'Salt',
  mith: 'Salt',
  doodh: 'Milk',
  dudh: 'Milk',
  'दूध': 'Milk',
  chai: 'Tea Leaves',
  'chai patti': 'Tea Leaves',
  sabun: 'Bath Soap',
  haldi: 'Turmeric Powder',
  mirch: 'Red Chilli Powder',
  besan: 'Gram Flour (Besan)',
  maida: 'Refined Flour (Maida)',
  poha: 'Flattened Rice (Poha)',
  ghee: 'Pure Ghee',
  biscuit: 'Biscuits',
  maggi: 'Instant Noodles',
  // Hardware, Electrical, Plumbing, HVAC, Construction
  'copper pipe': 'Copper Pipe',
  'copper pipes': 'Copper Pipe',
  capacitor: 'Run Capacitor',
  capacitors: 'Run Capacitor',
  'drain pipe': 'Drain Pipe',
  bracket: 'Mounting Bracket',
  'cpvc pipe': 'CPVC Pipe',
  'brass tap': 'Brass Water Tap',
  toti: 'Water Tap',
  tap: 'Water Tap',
  valve: 'Control Valve',
  cement: 'Cement',
  keel: 'Iron Nails',
  screw: 'Screws',
  screws: 'Screws',
  wire: 'Electrical Wire',
  mcb: 'MCB Switch',
  'mcb switch': 'MCB Switch',
  switch: 'Modular Switch',
  socket: 'Power Socket',
  paint: 'Wall Paint',
  putty: 'Wall Putty',
  primer: 'Wall Primer',
  plywood: 'Plywood Sheet',
  // Medical
  paracetamol: 'Paracetamol 500mg',
  'cough syrup': 'Cough Syrup',
  dolo: 'Dolo 650mg',
  ORS: 'ORS Hydration Pack',
};

const PHRASE_TRANSLATIONS: Array<[RegExp, string]> = [
  [/\bke udhaar mein\b/gi, 'to credit ledger (udhaar) of'],
  [/\bke khate mein\b/gi, 'to account of'],
  [/\budhaar mein\b/gi, 'on credit (udhaar)'],
  [/\bka split ac\b/gi, 'Split AC'],
  [/\bka ac\b/gi, 'AC'],
  [/\bbadla aur\b/gi, 'replaced and'],
  [/\bbadla\b/gi, 'replaced'],
  [/\bgas top up kiya\b/gi, 'performed refrigerant gas top-up'],
  [/\bfitting aur\b/gi, 'fitting and'],
  [/\brepair aur installation kaam complete kiya\b/gi, 'completed repair and installation work'],
  [/\bleakage repair kiya\b/gi, 'repaired leakage'],
  [/\bkaam complete kiya\b/gi, 'work completed'],
  [/\bmangwana hai\b/gi, 'need to order'],
  [/\border karaycha aahe\b/gi, 'need to order'],
  [/\bkitna hua\b/gi, 'total calculation'],
  [/\bkitna stock bacha hai\b/gi, 'check remaining stock'],
  [/\bpayment mila\b/gi, 'payment received'],
  [/\bjama karo\b/gi, 'deposit / payment received'],
  [/\blikh do\b/gi, 'record entry'],
  [/\bbill banao\b/gi, 'create bill'],
  [/\badd karo\b/gi, 'add to stock'],
  [/\brupaye\b/gi, 'INR'],
  [/\brupaiye\b/gi, 'INR'],
  [/\brupees\b/gi, 'INR'],
  [/\bkal\b/gi, 'tomorrow'],
  [/\baaj\b/gi, 'today'],
  [/\bparso\b/gi, 'day after tomorrow'],
  [/\bke\b/gi, 'of'],
  [/\bka\b/gi, 'of'],
  [/\baur\b/gi, 'and'],
  [/\bani\b/gi, 'and'],
  [/\bsathi\b/gi, 'for'],
  [/\bpe\b/gi, 'at'],
  [/\bmein\b/gi, 'in'],
  [/\bse\b/gi, 'from'],
  [/\bguna\b/gi, 'multiplied by'],
  [/\binto\b/gi, 'multiplied by'],
  // Regional script common tokens -> transliterated helpers
  [/उधार/g, 'udhaar'],
  [/बिल/g, 'bill'],
  [/खाता/g, 'khata'],
  [/आटा/g, 'aata'],
  [/जीरा/g, 'jeera'],
  [/चावल/g, 'chawal'],
  [/चीनी/g, 'cheeni'],
  [/तेल/g, 'tel'],
  [/दूध/g, 'doodh'],
  [/रुपये/g, 'rupaye'],
  [/किलो/g, 'kilo'],
  [/ग्राम/g, 'gram'],
  [/लीटर/g, 'litre'],
  [/कल/g, 'kal'],
  [/आज/g, 'aaj'],
  [/पाइप/g, 'pipe'],
  [/पैसे/g, 'rupaye'],
  [/स्टॉक/g, 'stock'],
];

export function detectLanguage(text: string): SupportedLanguage {
  for (const { lang, regex } of SCRIPT_RANGES) {
    if (regex.test(text)) {
      if (lang === 'Hindi' && MARATHI_MARKERS.test(text)) return 'Marathi';
      return lang;
    }
  }
  if (MARATHI_MARKERS.test(text)) return 'Marathi';
  if (HINDI_HINGLISH_MARKERS.test(text)) return 'Hinglish';
  return 'English';
}

export function normalizeLocalizedDigits(input: string): string {
  // Convert Devanagari / Bengali / Gujarati / Tamil / Telugu digits to ASCII 0-9
  const digitBases = [0x0966, 0x09e6, 0x0ae6, 0x0be6, 0x0c66];
  let out = input;
  for (const base of digitBases) {
    out = out.replace(new RegExp(`[${String.fromCharCode(base)}-${String.fromCharCode(base + 9)}]`, 'g'), (ch) =>
      String(ch.charCodeAt(0) - base),
    );
  }
  return out;
}

export function translateToEnglish(rawText: string): TranslationOutput {
  const cleaned = normalizeLocalizedDigits(rawText).trim();
  const detectedLanguage = detectLanguage(rawText);

  let normalized = cleaned;
  // Normalize known Devanagari words first so downstream parsers work across scripts
  for (const [pattern, replacement] of PHRASE_TRANSLATIONS) {
    normalized = normalized.replace(pattern, replacement);
  }

  const matchedTerms: Array<{ local: string; english: string }> = [];
  let englishText = normalized;

  // Replace trade terms with structured English labels while preserving readability
  const sortedGlossary = Object.entries(TRADE_GLOSSARY).sort((a, b) => b[0].length - a[0].length);
  for (const [local, english] of sortedGlossary) {
    const escaped = local.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\b`, 'gi');
    if (regex.test(englishText)) {
      matchedTerms.push({ local, english });
      englishText = englishText.replace(regex, english);
    }
  }

  // Clean up spacing
  englishText = englishText.replace(/\s+/g, ' ').trim();

  return {
    detectedLanguage,
    normalizedText: normalized,
    translatedEnglish: englishText,
    matchedTerms,
  };
}
