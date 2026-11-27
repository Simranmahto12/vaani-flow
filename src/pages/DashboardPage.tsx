import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, Mic, Settings, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import type {
  Customer,
  FieldJob,
  InventoryItem,
  Site,
  SiteMaterial,
  Transaction,
  TransactionItem,
} from '../../shared/types';
import { ShopkeeperDashboard } from '../components/ShopkeeperDashboard';
import { FieldWorkerDashboard } from '../components/FieldWorkerDashboard';
import { FloatingVoiceAssistant } from '../components/FloatingVoiceAssistant';
import { ROLE_META } from '../../shared/tradeConfig';

export const DashboardPage: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [itemLogs, setItemLogs] = useState<TransactionItem[]>([]);
  const [analytics, setAnalytics] = useState<{
    kpis: { todaySales: number; pendingUdhaar: number; todayProfit: number; lowStockCount: number };
    lowStockItems: InventoryItem[];
    dailySeries: Array<{ date: string; sales: number; profit: number; expenses: number }>;
  }>({
    kpis: { todaySales: 0, pendingUdhaar: 0, todayProfit: 0, lowStockCount: 0 },
    lowStockItems: [],
    dailySeries: [],
  });

  const [sites, setSites] = useState<Site[]>([]);
  const [siteMaterials, setSiteMaterials] = useState<SiteMaterial[]>([]);
  const [fieldJobs, setFieldJobs] = useState<FieldJob[]>([]);
  const [createdJobForPreview, setCreatedJobForPreview] = useState<FieldJob | null>(null);

  const loadWorkspaceData = useCallback(async () => {
    if (!user) return;
    if (user.role === 'field_worker') {
      const [sRes, mRes, jRes] = await Promise.all([api.getSites(), api.getSiteMaterials(), api.getFieldJobs()]);
      setSites(sRes.sites);
      setSiteMaterials(mRes.materials);
      setFieldJobs(jRes.jobs);
    } else {
      const [iRes, cRes, tRes, aRes] = await Promise.all([
        api.getInventory(),
        api.getCustomers(),
        api.getTransactions(),
        api.getAnalytics(),
      ]);
      setInventory(iRes.items);
      setCustomers(cRes.customers);
      setTransactions(tRes.transactions);
      setItemLogs(tRes.itemLogs);
      setAnalytics(aRes);
    }
  }, [user]);

  useEffect(() => {
    loadWorkspaceData();
  }, [loadWorkspaceData]);

  if (!user) return null;

  return (
    <div className="min-h-screen bg-[#FFFBF5] pb-24">
      {/* Top Workspace Bar */}
      <header className="sticky top-0 z-30 border-b border-[#EDE6DC] bg-white/95 backdrop-blur-md no-print">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link to="/" className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-600 text-white shadow-warm">
              <Mic className="h-5 w-5" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold text-[#171C34] sm:text-lg">
                  {user.businessName || user.name}
                </h1>
                {user.isDemo && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-extrabold text-orange-700">
                    <Sparkles className="h-3 w-3" /> Demo Mode
                  </span>
                )}
              </div>
              <p className="text-[11px] font-semibold text-[#646D8A]">
                {ROLE_META[user.role].label} • {user.trade} • Voice Language: {user.language}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/settings"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#EDE6DC] bg-[#FFFBF5] px-3 py-2 text-xs font-bold text-[#171C34] hover:border-orange-400"
            >
              <Settings className="h-4 w-4 text-orange-600" />
              <span className="hidden sm:inline">Settings</span>
            </Link>
            <button
              type="button"
              onClick={async () => {
                await logout();
                navigate('/');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#EDE6DC] bg-white px-3 py-2 text-xs font-bold text-[#31395E] hover:bg-red-50 hover:text-red-700"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Adaptive Workspace */}
      <main className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        {user.role === 'field_worker' ? (
          <FieldWorkerDashboard
            user={user}
            sites={sites}
            materials={siteMaterials}
            jobs={fieldJobs}
            onRefresh={loadWorkspaceData}
            externalPreviewJob={createdJobForPreview}
            onClearExternalPreviewJob={() => setCreatedJobForPreview(null)}
          />
        ) : (
          <ShopkeeperDashboard
            user={user}
            inventory={inventory}
            customers={customers}
            transactions={transactions}
            itemLogs={itemLogs}
            analytics={analytics}
            onRefresh={loadWorkspaceData}
          />
        )}
      </main>

      {/* Persistent Floating Microphone */}
      <FloatingVoiceAssistant
        user={user}
        inventory={inventory}
        sites={sites}
        onDataUpdated={loadWorkspaceData}
        onJobCreated={(job) => setCreatedJobForPreview(job)}
      />
    </div>
  );
};
