import type {
  Customer,
  FieldJob,
  InventoryItem,
  Site,
  SiteMaterial,
  Transaction,
  TransactionItem,
  UserProfile,
  VoiceInputSource,
  VoiceProcessResult,
} from '../../shared/types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers ?? {}),
    },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  // Auth
  me: () => request<{ user: UserProfile | null }>('/api/auth/me'),
  login: (identifier: string, password: string) =>
    request<{ user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    }),
  register: (payload: {
    name: string;
    phone?: string;
    email?: string;
    password: string;
    role?: string;
    trade?: string;
    language?: string;
  }) =>
    request<{ user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  demoLogin: (demoType: 'shopkeeper' | 'field_worker') =>
    request<{ user: UserProfile }>('/api/auth/demo', {
      method: 'POST',
      body: JSON.stringify({ demoType }),
    }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  // Profile & Settings
  updateProfile: (payload: Partial<UserProfile>) =>
    request<{ user: UserProfile }>('/api/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  // Unified Voice Pipeline
  processVoice: (text: string, source: VoiceInputSource) =>
    request<VoiceProcessResult>('/api/voice/process', {
      method: 'POST',
      body: JSON.stringify({ text, source }),
    }),

  // Inventory
  getInventory: () => request<{ items: InventoryItem[] }>('/api/inventory'),
  upsertInventory: (item: Partial<InventoryItem>) =>
    request<{ item: InventoryItem; merged?: boolean }>('/api/inventory', {
      method: 'POST',
      body: JSON.stringify(item),
    }),
  updateInventory: (id: string, item: Partial<InventoryItem>) =>
    request<{ item: InventoryItem }>(`/api/inventory/${id}`, {
      method: 'PUT',
      body: JSON.stringify(item),
    }),
  deleteInventory: (id: string) => request<{ ok: boolean }>(`/api/inventory/${id}`, { method: 'DELETE' }),

  // Customers & Transactions
  getCustomers: () => request<{ customers: Customer[] }>('/api/customers'),
  createCustomer: (payload: Partial<Customer>) =>
    request<{ customer: Customer }>('/api/customers', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getTransactions: (params?: { from?: string; to?: string; type?: string }) => {
    const qs = new URLSearchParams();
    if (params?.from) qs.set('from', params.from);
    if (params?.to) qs.set('to', params.to);
    if (params?.type) qs.set('type', params.type);
    const query = qs.toString();
    return request<{ transactions: Transaction[]; itemLogs: TransactionItem[] }>(
      `/api/transactions${query ? `?${query}` : ''}`,
    );
  },
  createBill: (payload: {
    customerName?: string;
    paymentMode: 'cash' | 'upi' | 'udhaar';
    items: Array<{
      inventoryId?: string | null;
      itemName: string;
      quantity: number;
      unit: string;
      rate: number;
      costRate?: number;
    }>;
    udhaarAmount?: number;
    note?: string;
    voiceRaw?: string;
    sourceMode?: string;
  }) =>
    request<{ transactionId: string; totalAmount: number; udhaarAdded: number }>('/api/transactions/bill', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createKhataEntry: (payload: {
    customerName: string;
    entryType: 'udhaar' | 'payment_received' | 'expense';
    amount: number;
    paymentMode: 'cash' | 'upi' | 'udhaar' | 'bank';
    note?: string;
    voiceRaw?: string;
    sourceMode?: string;
  }) =>
    request<{ transactionId: string }>('/api/transactions/khata', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getAnalytics: () =>
    request<{
      kpis: {
        todaySales: number;
        pendingUdhaar: number;
        todayProfit: number;
        lowStockCount: number;
        totalExpenses: number;
      };
      lowStockItems: InventoryItem[];
      dailySeries: Array<{ date: string; sales: number; profit: number; expenses: number }>;
    }>('/api/analytics'),

  // Field Worker
  getSites: () => request<{ sites: Site[] }>('/api/sites'),
  createSite: (payload: Partial<Site>) =>
    request<{ site: Site }>('/api/sites', { method: 'POST', body: JSON.stringify(payload) }),
  updateSite: (id: string, payload: Partial<Site>) =>
    request<{ site: Site }>(`/api/sites/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  getSiteMaterials: () => request<{ materials: SiteMaterial[] }>('/api/site-materials'),
  createSiteMaterials: (payload: {
    siteName: string;
    deliveryDate: string;
    status: string;
    items: Array<{ materialName: string; quantity: number; unit: string; estimatedCost: number }>;
    voiceRaw?: string;
  }) =>
    request<{ materials: SiteMaterial[] }>('/api/site-materials', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateSiteMaterial: (id: string, payload: Partial<SiteMaterial>) =>
    request<{ material: SiteMaterial }>(`/api/site-materials/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteSiteMaterial: (id: string) =>
    request<{ ok: boolean }>(`/api/site-materials/${id}`, { method: 'DELETE' }),
  getFieldJobs: () => request<{ jobs: FieldJob[] }>('/api/field-jobs'),
  createFieldJob: (payload: Partial<FieldJob>) =>
    request<{ job: FieldJob }>('/api/field-jobs', { method: 'POST', body: JSON.stringify(payload) }),
  updateFieldJob: (id: string, payload: Partial<FieldJob>) =>
    request<{ job: FieldJob }>(`/api/field-jobs/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),

  // Backup
  createBackup: () => request<{ ok: boolean; filename: string; createdAt: string }>('/api/backup', { method: 'POST' }),
};
