import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Calculator,
  IndianRupee,
  Package,
  Plus,
  Receipt,
  Search,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Customer, InventoryItem, Transaction, TransactionItem, UserProfile } from '../../shared/types';
import { api } from '../api/client';

interface Props {
  user: UserProfile;
  inventory: InventoryItem[];
  customers: Customer[];
  transactions: Transaction[];
  itemLogs: TransactionItem[];
  analytics: {
    kpis: { todaySales: number; pendingUdhaar: number; todayProfit: number; lowStockCount: number };
    lowStockItems: InventoryItem[];
    dailySeries: Array<{ date: string; sales: number; profit: number; expenses: number }>;
  };
  onRefresh: () => Promise<void>;
}

type TabId = 'overview' | 'billing' | 'khatabook' | 'inventory' | 'calculator' | 'analytics';

export const ShopkeeperDashboard: React.FC<Props> = ({
  user,
  inventory,
  customers,
  transactions,
  itemLogs,
  analytics,
  onRefresh,
}) => {
  const [tab, setTab] = useState<TabId>('overview');

  // Billing form state
  const [billCustomer, setBillCustomer] = useState('');
  const [billMode, setBillMode] = useState<'cash' | 'upi' | 'udhaar'>('cash');
  const [billItems, setBillItems] = useState<
    Array<{ inventoryId?: string | null; itemName: string; quantity: number; unit: string; rate: number; costRate: number }>
  >([]);
  const [selectedInvId, setSelectedInvId] = useState('');
  const [billQty, setBillQty] = useState(1);
  const [billBusy, setBillBusy] = useState(false);

  // Khata form state
  const [khataCust, setKhataCust] = useState('');
  const [khataType, setKhataType] = useState<'udhaar' | 'payment_received' | 'expense'>('udhaar');
  const [khataAmount, setKhataAmount] = useState('');
  const [khataNote, setKhataNote] = useState('');

  // Inventory search & add
  const [invSearch, setInvSearch] = useState('');
  const [newInv, setNewInv] = useState({ name: '', unit: 'kg', stock: 10, sellingPrice: 50, costPrice: 40, lowStockThreshold: 5 });

  // Calculator state
  const [calcExpr, setCalcExpr] = useState('');
  const [calcResult, setCalcResult] = useState<number | null>(null);

  // Analytics filter
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [txTypeFilter, setTxTypeFilter] = useState('all');

  const enabledTabs = useMemo(() => {
    const list: Array<{ id: TabId; label: string; icon: React.ElementType }> = [
      { id: 'overview', label: 'Overview', icon: TrendingUp },
    ];
    if (user.modules.includes('billing')) list.push({ id: 'billing', label: 'Voice Billing', icon: Receipt });
    if (user.modules.includes('khatabook')) list.push({ id: 'khatabook', label: 'Khatabook', icon: BookOpen });
    if (user.modules.includes('inventory')) list.push({ id: 'inventory', label: 'Inventory', icon: Package });
    if (user.modules.includes('calculator')) list.push({ id: 'calculator', label: 'Calculator', icon: Calculator });
    if (user.modules.includes('analytics')) list.push({ id: 'analytics', label: 'Analytics & Logs', icon: BarChart3 });
    return list;
  }, [user.modules]);

  const filteredInventory = useMemo(
    () =>
      inventory.filter(
        (i) =>
          i.name.toLowerCase().includes(invSearch.toLowerCase()) ||
          i.localAliases.toLowerCase().includes(invSearch.toLowerCase()),
      ),
    [inventory, invSearch],
  );

  const filteredTransactions = useMemo(
    () =>
      transactions.filter((t) => {
        const d = t.createdAt.slice(0, 10);
        if (fromDate && d < fromDate) return false;
        if (toDate && d > toDate) return false;
        if (txTypeFilter !== 'all' && t.type !== txTypeFilter) return false;
        return true;
      }),
    [transactions, fromDate, toDate, txTypeFilter],
  );

  const handleAddInvToBill = () => {
    const item = inventory.find((i) => i.id === selectedInvId);
    if (!item) return;
    setBillItems((prev) => [
      ...prev,
      {
        inventoryId: item.id,
        itemName: item.name,
        quantity: billQty,
        unit: item.unit,
        rate: item.sellingPrice,
        costRate: item.costPrice,
      },
    ]);
    setBillQty(1);
  };

  const handleSubmitBill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (billItems.length === 0) return;
    setBillBusy(true);
    try {
      await api.createBill({
        customerName: billCustomer || 'Walk-in Customer',
        paymentMode: billMode,
        items: billItems,
        sourceMode: 'form',
      });
      setBillItems([]);
      setBillCustomer('');
      await onRefresh();
    } finally {
      setBillBusy(false);
    }
  };

  const handleSubmitKhata = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(khataAmount);
    if (!amt || amt <= 0) return;
    await api.createKhataEntry({
      customerName: khataType === 'expense' ? 'Shop Expense' : khataCust || 'Walk-in Customer',
      entryType: khataType,
      amount: amt,
      paymentMode: khataType === 'udhaar' ? 'udhaar' : 'cash',
      note: khataNote || khataType,
      sourceMode: 'form',
    });
    setKhataAmount('');
    setKhataNote('');
    await onRefresh();
  };

  const handleAddInventory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newInv.name.trim()) return;
    await api.upsertInventory(newInv);
    setNewInv({ name: '', unit: 'kg', stock: 10, sellingPrice: 50, costPrice: 40, lowStockThreshold: 5 });
    await onRefresh();
  };

  const evaluateCalc = () => {
    try {
      const cleaned = calcExpr.replace(/[^0-9+\-*/().\s]/g, '');
      if (!cleaned) return;
      const fn = new Function(`return (${cleaned})`);
      const val = Number(fn());
      if (Number.isFinite(val)) setCalcResult(Math.round(val * 100) / 100);
    } catch {
      setCalcResult(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation pills */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {enabledTabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
              tab === id
                ? 'bg-[#171C34] text-white shadow-sm'
                : 'border border-[#EDE6DC] bg-white text-[#31395E] hover:border-orange-300'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {/* KPI OVERVIEW CARDS */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#EDE6DC] bg-white p-4 shadow-card">
          <div className="flex items-center justify-between text-xs font-bold text-[#646D8A]">
            <span>Today's Sales</span>
            <IndianRupee className="h-4 w-4 text-orange-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#171C34]">₹{analytics.kpis.todaySales.toLocaleString('en-IN')}</p>
          <p className="mt-0.5 text-[11px] text-emerald-600 font-semibold">Cash, UPI & Billed Credit</p>
        </div>

        <div className="rounded-2xl border border-[#EDE6DC] bg-white p-4 shadow-card">
          <div className="flex items-center justify-between text-xs font-bold text-[#646D8A]">
            <span>Pending Udhaar</span>
            <BookOpen className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-amber-700">₹{analytics.kpis.pendingUdhaar.toLocaleString('en-IN')}</p>
          <p className="mt-0.5 text-[11px] text-[#646D8A]">{customers.filter((c) => c.balanceUdhaar > 0).length} active accounts</p>
        </div>

        <div className="rounded-2xl border border-[#EDE6DC] bg-white p-4 shadow-card">
          <div className="flex items-center justify-between text-xs font-bold text-[#646D8A]">
            <span>Today's Profit / Loss</span>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <p className={`mt-2 text-2xl font-extrabold ${analytics.kpis.todayProfit >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
            {analytics.kpis.todayProfit >= 0 ? '+' : '-'}₹{Math.abs(analytics.kpis.todayProfit).toLocaleString('en-IN')}
          </p>
          <p className="mt-0.5 text-[11px] text-[#646D8A]">Margin minus today's expenses</p>
        </div>

        <div className="rounded-2xl border border-[#EDE6DC] bg-white p-4 shadow-card">
          <div className="flex items-center justify-between text-xs font-bold text-[#646D8A]">
            <span>Low Stock Alerts</span>
            <AlertTriangle className="h-4 w-4 text-red-500" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-red-600">{analytics.kpis.lowStockCount}</p>
          <p className="mt-0.5 text-[11px] text-[#646D8A]">Items at or below threshold</p>
        </div>
      </div>

      {/* OVERVIEW TAB */}
      {tab === 'overview' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="rounded-2xl border border-[#EDE6DC] bg-white p-5 shadow-card lg:col-span-7">
            <h3 className="text-sm font-extrabold text-[#171C34]">Recent Transactions</h3>
            <div className="mt-3 divide-y divide-slate-100">
              {transactions.slice(0, 6).map((t) => (
                <div key={t.id} className="flex items-center justify-between py-2.5 text-xs">
                  <div>
                    <p className="font-bold text-[#171C34]">
                      {t.customerName || 'Walk-in'} •{' '}
                      <span className="uppercase text-orange-600">{t.type.replace('_', ' ')}</span>
                    </p>
                    <p className="text-[#646D8A]">{t.note}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-extrabold text-[#171C34]">₹{t.totalAmount}</p>
                    <p className="text-[10px] text-[#646D8A]">{new Date(t.createdAt).toLocaleString()}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[#EDE6DC] bg-white p-5 shadow-card lg:col-span-5">
            <h3 className="text-sm font-extrabold text-[#171C34]">Low Stock Alerts</h3>
            {analytics.lowStockItems.length === 0 ? (
              <p className="mt-3 text-xs text-emerald-700 font-semibold">All inventory items are well stocked.</p>
            ) : (
              <div className="mt-3 space-y-2">
                {analytics.lowStockItems.map((i) => (
                  <div key={i.id} className="flex items-center justify-between rounded-xl bg-red-50 px-3 py-2 text-xs">
                    <div>
                      <p className="font-bold text-red-900">{i.name}</p>
                      <p className="text-[11px] text-red-700">Threshold: {i.lowStockThreshold} {i.unit}</p>
                    </div>
                    <span className="rounded-lg bg-white px-2.5 py-1 font-extrabold text-red-700">
                      {i.stock} {i.unit} left
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* BILLING TAB */}
      {tab === 'billing' && (
        <div className="rounded-2xl border border-[#EDE6DC] bg-white p-5 shadow-card">
          <h3 className="text-base font-extrabold text-[#171C34]">Quick Counter & Voice Bill Builder</h3>
          <p className="text-xs text-[#646D8A]">Tip: Tap the orange Speak Command mic to bill hands-free in seconds.</p>
          <form onSubmit={handleSubmitBill} className="mt-4 space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                placeholder="Customer Name (optional for cash, required for udhaar)"
                value={billCustomer}
                onChange={(e) => setBillCustomer(e.target.value)}
                className="rounded-xl border border-[#E6DDD0] px-3.5 py-2 text-sm"
              />
              <select
                value={billMode}
                onChange={(e) => setBillMode(e.target.value as 'cash' | 'upi' | 'udhaar')}
                className="rounded-xl border border-[#E6DDD0] px-3.5 py-2 text-sm font-semibold"
              >
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="udhaar">Udhaar (Credit to Khata)</option>
              </select>
            </div>

            <div className="flex flex-wrap gap-2">
              <select
                value={selectedInvId}
                onChange={(e) => setSelectedInvId(e.target.value)}
                className="flex-1 rounded-xl border border-[#E6DDD0] px-3 py-2 text-sm"
              >
                <option value="">Select product from inventory...</option>
                {inventory.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name} — ₹{i.sellingPrice}/{i.unit} ({i.stock} left)
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={0.1}
                step="any"
                value={billQty}
                onChange={(e) => setBillQty(Number(e.target.value))}
                className="w-24 rounded-xl border border-[#E6DDD0] px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={handleAddInvToBill}
                className="inline-flex items-center gap-1 rounded-xl bg-[#171C34] px-4 py-2 text-xs font-bold text-white"
              >
                <Plus className="h-4 w-4" /> Add
              </button>
            </div>

            {billItems.length > 0 && (
              <div className="rounded-xl border border-[#EDE6DC] p-3 space-y-2">
                {billItems.map((it, idx) => (
                  <div key={idx} className="flex items-center justify-between text-xs">
                    <span>
                      {it.itemName} ({it.quantity} {it.unit} × ₹{it.rate})
                    </span>
                    <div className="flex items-center gap-3">
                      <span className="font-bold">₹{Math.round(it.quantity * it.rate)}</span>
                      <button
                        type="button"
                        onClick={() => setBillItems((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-red-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
                <div className="flex justify-between border-t pt-2 text-sm font-extrabold">
                  <span>Total</span>
                  <span>₹{Math.round(billItems.reduce((s, i) => s + i.quantity * i.rate, 0))}</span>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={billBusy || billItems.length === 0}
              className="rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
            >
              {billBusy ? 'Saving...' : 'Confirm Bill & Update Stock'}
            </button>
          </form>
        </div>
      )}

      {/* KHATABOOK TAB */}
      {tab === 'khatabook' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="rounded-2xl border border-[#EDE6DC] bg-white p-5 shadow-card lg:col-span-5">
            <h3 className="text-base font-extrabold text-[#171C34]">Record Khata / Expense Entry</h3>
            <form onSubmit={handleSubmitKhata} className="mt-3 space-y-3">
              <select
                value={khataType}
                onChange={(e) => setKhataType(e.target.value as 'udhaar' | 'payment_received' | 'expense')}
                className="w-full rounded-xl border border-[#E6DDD0] px-3 py-2 text-sm font-semibold"
              >
                <option value="udhaar">Credit Given (Udhaar)</option>
                <option value="payment_received">Payment Received (Jama)</option>
                <option value="expense">Shop Expense (Kharcha)</option>
              </select>
              {khataType !== 'expense' && (
                <input
                  required
                  placeholder="Customer Name (e.g. Rameshwar)"
                  value={khataCust}
                  onChange={(e) => setKhataCust(e.target.value)}
                  className="w-full rounded-xl border border-[#E6DDD0] px-3 py-2 text-sm"
                />
              )}
              <input
                required
                type="number"
                placeholder="Amount (₹)"
                value={khataAmount}
                onChange={(e) => setKhataAmount(e.target.value)}
                className="w-full rounded-xl border border-[#E6DDD0] px-3 py-2 text-sm"
              />
              <input
                placeholder="Note (e.g. Grocery credit / UPI payment)"
                value={khataNote}
                onChange={(e) => setKhataNote(e.target.value)}
                className="w-full rounded-xl border border-[#E6DDD0] px-3 py-2 text-sm"
              />
              <button type="submit" className="w-full rounded-xl bg-orange-600 py-2.5 text-sm font-bold text-white">
                Save Khata Entry
              </button>
            </form>
          </div>

          <div className="rounded-2xl border border-[#EDE6DC] bg-white p-5 shadow-card lg:col-span-7">
            <h3 className="text-base font-extrabold text-[#171C34]">Customer Udhaar Balances</h3>
            <div className="mt-3 divide-y divide-slate-100">
              {customers.map((c) => (
                <div key={c.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <p className="font-bold text-[#171C34]">{c.name}</p>
                    <p className="text-xs text-[#646D8A]">{c.phone || c.address || 'Regular Customer'}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`font-extrabold ${c.balanceUdhaar > 0 ? 'text-amber-700' : 'text-emerald-600'}`}>
                      ₹{c.balanceUdhaar.toLocaleString('en-IN')}
                    </span>
                    {c.balanceUdhaar > 0 && (
                      <button
                        type="button"
                        onClick={async () => {
                          await api.createKhataEntry({
                            customerName: c.name,
                            entryType: 'payment_received',
                            amount: c.balanceUdhaar,
                            paymentMode: 'cash',
                            note: 'Full udhaar settled',
                          });
                          await onRefresh();
                        }}
                        className="rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100"
                      >
                        Mark Paid
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* INVENTORY TAB */}
      {tab === 'inventory' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#EDE6DC] bg-white p-5 shadow-card">
            <h3 className="text-sm font-extrabold text-[#171C34]">Add / Restock Product</h3>
            <form onSubmit={handleAddInventory} className="mt-3 grid gap-2 sm:grid-cols-6">
              <input
                required
                placeholder="Product Name"
                value={newInv.name}
                onChange={(e) => setNewInv({ ...newInv, name: e.target.value })}
                className="rounded-xl border border-[#E6DDD0] px-3 py-2 text-xs sm:col-span-2"
              />
              <input
                type="number"
                placeholder="Stock Qty"
                value={newInv.stock}
                onChange={(e) => setNewInv({ ...newInv, stock: Number(e.target.value) })}
                className="rounded-xl border border-[#E6DDD0] px-3 py-2 text-xs"
              />
              <input
                placeholder="Unit (kg/pcs)"
                value={newInv.unit}
                onChange={(e) => setNewInv({ ...newInv, unit: e.target.value })}
                className="rounded-xl border border-[#E6DDD0] px-3 py-2 text-xs"
              />
              <input
                type="number"
                placeholder="Selling ₹"
                value={newInv.sellingPrice}
                onChange={(e) => setNewInv({ ...newInv, sellingPrice: Number(e.target.value) })}
                className="rounded-xl border border-[#E6DDD0] px-3 py-2 text-xs"
              />
              <button type="submit" className="rounded-xl bg-orange-600 px-4 py-2 text-xs font-bold text-white">
                Save Stock
              </button>
            </form>
          </div>

          <div className="rounded-2xl border border-[#EDE6DC] bg-white p-5 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-base font-extrabold text-[#171C34]">Live Inventory ({filteredInventory.length})</h3>
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#646D8A]" />
                <input
                  placeholder="Search product or Hindi alias..."
                  value={invSearch}
                  onChange={(e) => setInvSearch(e.target.value)}
                  className="rounded-xl border border-[#E6DDD0] pl-8 pr-3 py-1.5 text-xs"
                />
              </div>
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 text-[#646D8A]">
                  <tr>
                    <th className="py-2">Product</th>
                    <th className="py-2">Stock</th>
                    <th className="py-2">Selling Rate</th>
                    <th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredInventory.map((i) => {
                    const isLow = i.stock <= i.lowStockThreshold;
                    return (
                      <tr key={i.id}>
                        <td className="py-2.5">
                          <p className="font-bold text-[#171C34]">{i.name}</p>
                          <p className="text-[11px] text-[#646D8A]">{i.localAliases}</p>
                        </td>
                        <td className="py-2.5">
                          <span
                            className={`rounded-lg px-2 py-0.5 font-bold ${
                              isLow ? 'bg-red-100 text-red-700' : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {i.stock} {i.unit}
                          </span>
                        </td>
                        <td className="py-2.5 font-semibold">₹{i.sellingPrice}/{i.unit}</td>
                        <td className="py-2.5 text-right space-x-2">
                          <button
                            type="button"
                            onClick={async () => {
                              await api.updateInventory(i.id, { stock: i.stock + 5 });
                              await onRefresh();
                            }}
                            className="rounded-lg bg-orange-50 px-2 py-1 font-bold text-orange-700"
                          >
                            +5
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await api.deleteInventory(i.id);
                              await onRefresh();
                            }}
                            className="text-red-500"
                          >
                            <Trash2 className="inline h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* VOICE CALCULATOR TAB */}
      {tab === 'calculator' && (
        <div className="mx-auto max-w-md rounded-2xl border border-[#EDE6DC] bg-white p-6 shadow-card">
          <h3 className="text-base font-extrabold text-[#171C34]">Smart Business Calculator</h3>
          <p className="text-xs text-[#646D8A]">Type an expression or speak "18 guna 45 plus 120 kitna hua?"</p>
          <div className="mt-4 flex gap-2">
            <input
              value={calcExpr}
              onChange={(e) => setCalcExpr(e.target.value)}
              placeholder="e.g. 18 * 45 + 120"
              className="flex-1 rounded-xl border border-[#E6DDD0] px-3.5 py-2.5 text-sm font-mono"
            />
            <button
              type="button"
              onClick={evaluateCalc}
              className="rounded-xl bg-[#171C34] px-4 py-2 text-xs font-bold text-white"
            >
              =
            </button>
          </div>
          {calcResult !== null && (
            <div className="mt-4 rounded-xl bg-orange-50 p-4">
              <p className="text-xs font-bold text-orange-700">Calculated Total</p>
              <p className="text-3xl font-extrabold text-[#171C34]">₹{calcResult}</p>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await api.createBill({
                      customerName: 'Walk-in Customer',
                      paymentMode: 'cash',
                      items: [{ itemName: 'Calculated Sale', quantity: 1, unit: 'pcs', rate: calcResult }],
                      note: `Calc: ${calcExpr}`,
                    });
                    await onRefresh();
                    setTab('overview');
                  }}
                  className="rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-bold text-white"
                >
                  Add to Bill
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const name = window.prompt('Customer name for Khata:', 'Rameshwar');
                    if (!name) return;
                    await api.createKhataEntry({
                      customerName: name,
                      entryType: 'udhaar',
                      amount: calcResult,
                      paymentMode: 'udhaar',
                      note: `Calc: ${calcExpr}`,
                    });
                    await onRefresh();
                    setTab('khatabook');
                  }}
                  className="rounded-lg bg-[#171C34] px-3 py-1.5 text-xs font-bold text-white"
                >
                  Save to Khata
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* DATE-WISE ANALYTICS & ITEM-LEVEL LOGS TAB */}
      {tab === 'analytics' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-[#EDE6DC] bg-white p-5 shadow-card">
            <h3 className="text-base font-extrabold text-[#171C34]">Daily Sales & Profit Overview</h3>
            <div className="mt-4 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.dailySeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1EBE2" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="sales" name="Sales (₹)" fill="#EA580C" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="profit" name="Profit (₹)" fill="#059669" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Date-Wise Transaction Filter */}
          <div className="rounded-2xl border border-[#EDE6DC] bg-white p-5 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-base font-extrabold text-[#171C34]">Date-Wise Transactions</h3>
              <div className="flex flex-wrap gap-2 text-xs">
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="rounded-lg border border-[#E6DDD0] px-2 py-1"
                />
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="rounded-lg border border-[#E6DDD0] px-2 py-1"
                />
                <select
                  value={txTypeFilter}
                  onChange={(e) => setTxTypeFilter(e.target.value)}
                  className="rounded-lg border border-[#E6DDD0] px-2 py-1 font-semibold"
                >
                  <option value="all">All Types</option>
                  <option value="sale">Sales</option>
                  <option value="udhaar">Udhaar</option>
                  <option value="payment_received">Payments</option>
                  <option value="expense">Expenses</option>
                </select>
              </div>
            </div>
            <div className="mt-3 divide-y divide-slate-100 text-xs">
              {filteredTransactions.map((t) => (
                <div key={t.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-bold text-[#171C34]">
                      {t.customerName || 'Walk-in'} ({t.type.replace('_', ' ')})
                    </p>
                    <p className="text-[#646D8A]">{t.note}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-extrabold">₹{t.totalAmount}</p>
                    <p className="text-[10px] text-[#646D8A]">{t.createdAt.slice(0, 10)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Item-Level Logs */}
          <div className="rounded-2xl border border-[#EDE6DC] bg-white p-5 shadow-card">
            <h3 className="text-base font-extrabold text-[#171C34]">Item-Level Sales & Stock Change Logs</h3>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 text-[#646D8A]">
                  <tr>
                    <th className="py-2">Product</th>
                    <th className="py-2">Qty Sold</th>
                    <th className="py-2">Rate</th>
                    <th className="py-2">Stock Change</th>
                    <th className="py-2">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {itemLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-2 font-bold text-[#171C34]">{log.itemName}</td>
                      <td className="py-2">
                        {log.quantity} {log.unit}
                      </td>
                      <td className="py-2">₹{log.rate}</td>
                      <td className="py-2 font-semibold text-orange-700">
                        {log.stockBefore !== null && log.stockAfter !== null
                          ? `${log.stockBefore} → ${log.stockAfter}`
                          : 'Manual item'}
                      </td>
                      <td className="py-2 text-[#646D8A]">{new Date(log.createdAt).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
