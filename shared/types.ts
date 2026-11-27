export type UserRole = 'shopkeeper' | 'wholesaler' | 'field_worker';

export type TradeType =
  | 'Kirana'
  | 'Hardware'
  | 'Medical'
  | 'Electronics'
  | 'Garments'
  | 'Electrician'
  | 'Plumber'
  | 'AC Mechanic'
  | 'Carpenter'
  | 'Painter'
  | 'General';

export type SupportedLanguage =
  | 'Hinglish'
  | 'Hindi'
  | 'English'
  | 'Marathi'
  | 'Tamil'
  | 'Telugu'
  | 'Bengali'
  | 'Gujarati';

export type ModuleId =
  | 'billing'
  | 'khatabook'
  | 'inventory'
  | 'calculator'
  | 'analytics'
  | 'site_logs'
  | 'pdf_invoicing';

export interface UserProfile {
  id: string;
  name: string;
  phone: string;
  email: string;
  role: UserRole;
  trade: TradeType;
  language: SupportedLanguage;
  modules: ModuleId[];
  businessName: string;
  businessPhone: string;
  businessAddress: string;
  gstin?: string;
  onboardingCompleted: boolean;
  isDemo: boolean;
  createdAt: string;
}

export interface InventoryItem {
  id: string;
  userId: string;
  name: string;
  localAliases: string;
  category: string;
  sku: string;
  unit: string;
  stock: number;
  lowStockThreshold: number;
  costPrice: number;
  sellingPrice: number;
  updatedAt: string;
}

export interface Customer {
  id: string;
  userId: string;
  name: string;
  phone: string;
  address: string;
  balanceUdhaar: number;
  updatedAt: string;
}

export type TransactionType = 'sale' | 'udhaar' | 'payment_received' | 'expense';

export interface TransactionItem {
  id: string;
  transactionId: string;
  inventoryId?: string | null;
  itemName: string;
  quantity: number;
  unit: string;
  rate: number;
  costRate: number;
  lineTotal: number;
  stockBefore?: number | null;
  stockAfter?: number | null;
  createdAt: string;
}

export interface Transaction {
  id: string;
  userId: string;
  type: TransactionType;
  customerId?: string | null;
  customerName?: string | null;
  paymentMode: 'cash' | 'upi' | 'udhaar' | 'bank';
  totalAmount: number;
  profitAmount: number;
  note: string;
  voiceRaw?: string | null;
  sourceMode: 'live-mic' | 'manual-text' | 'demo-sample' | 'form';
  createdAt: string;
  items?: TransactionItem[];
}

export interface Site {
  id: string;
  userId: string;
  name: string;
  address: string;
  clientName: string;
  clientPhone: string;
  status: 'Active' | 'Completed' | 'On Hold';
  createdAt: string;
}

export type MaterialStatus = 'Needed' | 'To Order' | 'Purchased';

export interface SiteMaterial {
  id: string;
  userId: string;
  siteId?: string | null;
  siteName: string;
  materialName: string;
  quantity: number;
  unit: string;
  estimatedCost: number;
  deliveryDate: string;
  status: MaterialStatus;
  voiceRaw?: string | null;
  createdAt: string;
}

export interface FieldJobMaterialUsed {
  name: string;
  quantity: number;
  unit: string;
  rate: number;
  total: number;
}

export interface FieldJob {
  id: string;
  userId: string;
  siteId?: string | null;
  siteName: string;
  customerName: string;
  customerPhone: string;
  siteAddress: string;
  originalDescription: string;
  englishDescription: string;
  labourCharge: number;
  materials: FieldJobMaterialUsed[];
  materialsTotal: number;
  totalAmount: number;
  status: 'Completed' | 'In Progress' | 'Invoiced';
  invoiceNumber: string;
  createdAt: string;
}

export type VoiceInputSource = 'live-mic' | 'manual-text' | 'demo-sample';

export type VoiceIntentType =
  | 'CREATE_BILL'
  | 'KHATA_ENTRY'
  | 'CALCULATION'
  | 'INVENTORY_ADD'
  | 'INVENTORY_SEARCH'
  | 'SITE_MATERIAL'
  | 'FIELD_JOB_INVOICE'
  | 'UNKNOWN';

export interface ParsedBillLine {
  inventoryId?: string | null;
  itemName: string;
  originalTerm?: string;
  quantity: number;
  unit: string;
  rate: number;
  costRate: number;
  lineTotal: number;
  matchedFromCatalog: boolean;
}

export interface EditableVoiceDraft {
  bill?: {
    customerName: string;
    paymentMode: 'cash' | 'upi' | 'udhaar';
    items: ParsedBillLine[];
    udhaarAmount: number;
    note: string;
  };
  khata?: {
    customerName: string;
    entryType: 'udhaar' | 'payment_received' | 'expense';
    amount: number;
    paymentMode: 'cash' | 'upi' | 'udhaar' | 'bank';
    note: string;
  };
  calculation?: {
    expression: string;
    result: number;
    summary: string;
    suggestedItemName: string;
  };
  inventory?: {
    action: 'add' | 'search';
    itemName: string;
    quantity: number;
    unit: string;
    sellingPrice: number;
    costPrice: number;
    lowStockThreshold: number;
    matchedItems?: InventoryItem[];
  };
  siteMaterial?: {
    siteName: string;
    deliveryDate: string;
    status: MaterialStatus;
    items: Array<{
      materialName: string;
      quantity: number;
      unit: string;
      estimatedCost: number;
    }>;
  };
  fieldJob?: {
    siteName: string;
    customerName: string;
    customerPhone: string;
    siteAddress: string;
    originalDescription: string;
    englishDescription: string;
    labourCharge: number;
    materials: FieldJobMaterialUsed[];
  };
}

export interface VoiceProcessResult {
  rawText: string;
  source: VoiceInputSource;
  detectedLanguage: SupportedLanguage;
  translatedEnglish: string;
  intent: VoiceIntentType;
  confidence: number;
  intentReason: string;
  draft: EditableVoiceDraft;
  warnings: string[];
  timestamp: string;
}
