import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Calculator,
  CheckCircle2,
  ClipboardList,
  FileText,
  HardHat,
  Languages,
  Mic,
  Package,
  Receipt,
  Sparkles,
  Store,
  Truck,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { processVoiceCommand } from '../../shared/voice/pipeline';
import { SUPPORTED_LANGUAGES } from '../../shared/tradeConfig';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { InventoryItem, Site } from '../../shared/types';

const SAMPLE_CATALOG: InventoryItem[] = [
  {
    id: 'demo-aata',
    userId: 'demo',
    name: 'Whole Wheat Flour (Aata)',
    localAliases: 'aata,atta,flour',
    category: 'Grains',
    sku: 'KIR-001',
    unit: 'kg',
    stock: 50,
    lowStockThreshold: 10,
    costPrice: 36,
    sellingPrice: 44,
    updatedAt: '',
  },
  {
    id: 'demo-jeera',
    userId: 'demo',
    name: 'Cumin Seeds (Jeera)',
    localAliases: 'jeera,jira,cumin',
    category: 'Spices',
    sku: 'KIR-002',
    unit: 'kg',
    stock: 8,
    lowStockThreshold: 3,
    costPrice: 280,
    sellingPrice: 360,
    updatedAt: '',
  },
];

const SAMPLE_SITES: Site[] = [
  {
    id: 's1',
    userId: 'demo',
    name: 'Andheri West Site',
    address: '402 Crystal Plaza, Andheri West, Mumbai',
    clientName: 'Rajesh Sharma',
    clientPhone: '9820998877',
    status: 'Active',
    createdAt: '',
  },
];

const PRESET_EXAMPLES = {
  shopkeeper: {
    label: 'Shopkeeper Bill + Udhaar',
    command: '2 kilo aata, 250 gram jeera, Rameshwar ke udhaar mein 140 rupaye likh do.',
    role: 'shopkeeper' as const,
  },
  field: {
    label: 'Field Worker English Invoice',
    command:
      'Andheri West site pe Rajesh Sharma ka split AC capacitor badla aur gas top up kiya, labour 850 rupaye, 1 capacitor 450 ka.',
    role: 'field_worker' as const,
  },
};

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const { setUser } = useAuth();
  const [previewMode, setPreviewMode] = useState<'shopkeeper' | 'field'>('shopkeeper');
  const [previewInput, setPreviewInput] = useState(PRESET_EXAMPLES.shopkeeper.command);
  const [demoLoading, setDemoLoading] = useState(false);

  const parsedPreview = useMemo(
    () =>
      processVoiceCommand(previewInput || PRESET_EXAMPLES[previewMode].command, 'demo-sample', {
        role: PRESET_EXAMPLES[previewMode].role,
        inventory: SAMPLE_CATALOG,
        sites: SAMPLE_SITES,
      }),
    [previewInput, previewMode],
  );

  const handleQuickDemo = async (type: 'shopkeeper' | 'field_worker') => {
    setDemoLoading(true);
    try {
      const { user } = await api.demoLogin(type);
      setUser(user);
      navigate('/dashboard');
    } catch {
      navigate('/login');
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFFBF5] text-[#171C34]">
      <Navbar />

      {/* HERO SECTION */}
      <section className="relative overflow-hidden pt-10 pb-16 sm:pt-16 sm:pb-24">
        <div className="pointer-events-none absolute -top-24 right-0 h-96 w-96 rounded-full bg-orange-200/40 blur-3xl" />
        <div className="pointer-events-none absolute bottom-0 -left-24 h-80 w-80 rounded-full bg-amber-100/60 blur-3xl" />

        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:items-center lg:px-8">
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-orange-200 bg-orange-50 px-3.5 py-1.5 text-xs font-bold text-orange-700">
              <Languages className="h-3.5 w-3.5" />
              8 Indian Languages • Hindi • Hinglish • Marathi • Tamil • Telugu • Bengali • Gujarati
            </div>

            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-[#171C34] sm:text-5xl lg:text-[52px] lg:leading-[1.12]">
              India Runs on Voice –{' '}
              <span className="bg-gradient-to-r from-orange-600 to-amber-600 bg-clip-text text-transparent">
                Run Your Business Hands-Free.
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#475073] sm:text-lg">
              Speak naturally in Hindi, Hinglish, or your regional language. Vaani Flow turns everyday speech into
              itemised bills, digital khatabook entries, stock updates, site material lists, and crisp English PDF
              invoices — with zero typing friction.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-2xl bg-orange-600 px-6 py-3.5 text-base font-bold text-white shadow-warm hover:bg-orange-700 transition"
              >
                Start Free
                <ArrowRight className="h-4 w-4" />
              </Link>
              <button
                type="button"
                disabled={demoLoading}
                onClick={() => handleQuickDemo('shopkeeper')}
                className="inline-flex items-center gap-2 rounded-2xl border border-[#171C34]/15 bg-white px-6 py-3.5 text-base font-bold text-[#171C34] shadow-card hover:border-orange-400 hover:bg-orange-50/50 transition"
              >
                <Sparkles className="h-4 w-4 text-orange-600" />
                {demoLoading ? 'Launching Demo...' : 'Live Demo'}
              </button>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-5 text-xs font-semibold text-[#475073]">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Editable Confirmation Before Saving
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Works on Mobile & Counter
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Instant English PDF Invoices
              </span>
            </div>
          </div>

          {/* INTERACTIVE VOICE CONVERSION PREVIEW */}
          <div className="lg:col-span-6">
            <div className="rounded-3xl border border-[#EDE6DC] bg-white p-5 shadow-card sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F3EDE4] pb-4">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-orange-100 text-orange-600">
                    <Mic className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-orange-600">
                      Interactive Voice Preview
                    </p>
                    <p className="text-xs text-[#646D8A]">Live shared pipeline • Try editing the command below</p>
                  </div>
                </div>
                <div className="flex rounded-xl bg-[#FFF7ED] p-1 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewMode('shopkeeper');
                      setPreviewInput(PRESET_EXAMPLES.shopkeeper.command);
                    }}
                    className={`rounded-lg px-3 py-1.5 transition ${
                      previewMode === 'shopkeeper' ? 'bg-orange-600 text-white' : 'text-[#475073]'
                    }`}
                  >
                    Shopkeeper Bill
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewMode('field');
                      setPreviewInput(PRESET_EXAMPLES.field.command);
                    }}
                    className={`rounded-lg px-3 py-1.5 transition ${
                      previewMode === 'field' ? 'bg-orange-600 text-white' : 'text-[#475073]'
                    }`}
                  >
                    Field Invoice
                  </button>
                </div>
              </div>

              <div className="mt-4">
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#646D8A]">
                  Spoken Hinglish / Regional Command (Demo Sample)
                </label>
                <textarea
                  rows={2}
                  value={previewInput}
                  onChange={(e) => setPreviewInput(e.target.value)}
                  className="mt-1.5 w-full rounded-2xl border border-[#E6DDD0] bg-[#FFFBF5] px-4 py-3 text-sm font-medium text-[#171C34] focus:border-orange-500 focus:outline-none"
                />
              </div>

              <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                    Intent: {parsedPreview.intent.replace('_', ' ')}
                  </span>
                  <span className="text-[11px] font-semibold text-[#475073]">
                    Detected: <strong>{parsedPreview.detectedLanguage}</strong> → English Structured Output
                  </span>
                </div>

                {parsedPreview.draft.bill && (
                  <div className="mt-3 space-y-2 rounded-xl bg-white p-3.5 text-sm shadow-sm">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <span className="font-bold text-[#171C34]">
                        Customer: {parsedPreview.draft.bill.customerName || 'Walk-in'}
                      </span>
                      <span className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-bold uppercase text-amber-800">
                        {parsedPreview.draft.bill.paymentMode}
                      </span>
                    </div>
                    {parsedPreview.draft.bill.items.map((it, idx) => (
                      <div key={idx} className="flex items-center justify-between text-xs sm:text-sm">
                        <span className="text-[#31395E]">
                          {it.itemName} ({it.quantity} {it.unit})
                        </span>
                        <span className="font-bold text-[#171C34]">₹{it.lineTotal}</span>
                      </div>
                    ))}
                    <div className="flex items-center justify-between border-t border-slate-100 pt-2 font-extrabold text-orange-600">
                      <span>Recorded Udhaar / Total</span>
                      <span>
                        ₹
                        {parsedPreview.draft.bill.udhaarAmount ||
                          parsedPreview.draft.bill.items.reduce((s, i) => s + i.lineTotal, 0)}
                      </span>
                    </div>
                  </div>
                )}

                {parsedPreview.draft.fieldJob && (
                  <div className="mt-3 space-y-2 rounded-xl bg-white p-3.5 text-sm shadow-sm">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <span className="font-bold text-[#171C34]">
                        Invoice • {parsedPreview.draft.fieldJob.customerName}
                      </span>
                      <span className="text-xs font-semibold text-[#646D8A]">
                        {parsedPreview.draft.fieldJob.siteName}
                      </span>
                    </div>
                    <p className="text-xs text-[#475073]">{parsedPreview.draft.fieldJob.englishDescription}</p>
                    <div className="flex justify-between text-xs">
                      <span>Skilled Labour Charge</span>
                      <span className="font-bold">₹{parsedPreview.draft.fieldJob.labourCharge}</span>
                    </div>
                    {parsedPreview.draft.fieldJob.materials.map((m, i) => (
                      <div key={i} className="flex justify-between text-xs">
                        <span>
                          {m.name} ({m.quantity} {m.unit})
                        </span>
                        <span className="font-bold">₹{m.total}</span>
                      </div>
                    ))}
                    <div className="flex justify-between border-t border-slate-100 pt-2 font-extrabold text-emerald-700">
                      <span>English Invoice Total</span>
                      <span>
                        ₹
                        {parsedPreview.draft.fieldJob.labourCharge +
                          parsedPreview.draft.fieldJob.materials.reduce((s, m) => s + m.total, 0)}
                      </span>
                    </div>
                  </div>
                )}

                {!parsedPreview.draft.bill && !parsedPreview.draft.fieldJob && (
                  <p className="mt-2 text-xs font-medium text-[#31395E]">
                    English Interpretation: {parsedPreview.translatedEnglish}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Language Strip */}
        <div className="mx-auto mt-12 max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-center gap-2.5 rounded-2xl border border-[#EDE6DC] bg-white px-4 py-3 text-xs font-semibold text-[#475073]">
            <span className="mr-1 font-bold text-[#171C34]">Supported Languages:</span>
            {SUPPORTED_LANGUAGES.map((l) => (
              <span key={l.id} className="rounded-lg bg-[#FFF7ED] px-2.5 py-1 text-orange-800">
                {l.nativeLabel}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* WHO IT'S FOR */}
      <section id="who-its-for" className="border-t border-[#EDE6DC] bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-orange-600">Who It's For</p>
            <h2 className="mt-2 text-3xl font-extrabold text-[#171C34] sm:text-4xl">
              One Platform That Adapts to Your Trade
            </h2>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {[
              {
                icon: Store,
                title: 'Shopkeepers',
                badge: 'Kirana • Medical • Hardware • Garments',
                desc: 'Bill rush-hour customers by speaking, auto-deduct stock, and update customer udhaar khatas in one sentence.',
                sample: '"2 kilo aata, 250 gram jeera, Rameshwar ke udhaar mein 140 rupaye likh do."',
                demoType: 'shopkeeper' as const,
              },
              {
                icon: Truck,
                title: 'Wholesalers',
                badge: 'Bulk Traders • Distributors • Mandi',
                desc: 'Track bulk quantities, party-wise credit ledgers, daily profit & loss, and item-level stock movement logs.',
                sample: '"20 kilo chawal aur 5 litre tel Annapurna ke khate mein likh do."',
                demoType: 'shopkeeper' as const,
              },
              {
                icon: HardHat,
                title: 'Field Workers',
                badge: 'AC Mechanic • Electrician • Plumber • Painter',
                desc: 'Log site material requirements on the move and convert regional job notes into clean English PDF invoices.',
                sample: '"Andheri site pe 2 copper pipes aur 1 capacitor kal mangwana hai."',
                demoType: 'field_worker' as const,
              },
            ].map((card) => (
              <div
                key={card.title}
                className="flex flex-col justify-between rounded-3xl border border-[#EDE6DC] bg-[#FFFBF5] p-6 shadow-card"
              >
                <div>
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-100 text-orange-600">
                    <card.icon className="h-6 w-6" />
                  </div>
                  <p className="mt-4 text-xs font-bold uppercase tracking-wider text-orange-600">{card.badge}</p>
                  <h3 className="mt-1 text-xl font-extrabold text-[#171C34]">{card.title}</h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#475073]">{card.desc}</p>
                  <div className="mt-4 rounded-xl border border-orange-200/70 bg-white p-3 text-xs italic text-[#31395E]">
                    {card.sample}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleQuickDemo(card.demoType)}
                  className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-orange-600 hover:text-orange-700"
                >
                  Launch {card.title} Demo <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section id="features" className="border-t border-[#EDE6DC] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-widest text-orange-600">Core Capabilities</p>
            <h2 className="mt-2 text-3xl font-extrabold text-[#171C34] sm:text-4xl">
              Every Everyday Tool, Powered by One Voice Engine
            </h2>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: Mic, title: 'Voice Onboarding', desc: 'Set up your role, trade, language & modules via voice or quick taps.' },
              { icon: Receipt, title: 'Smart Billing', desc: 'Speak items, quantities & customer names; edit before saving.' },
              { icon: Calculator, title: 'Voice Calculator', desc: 'Speak quick math and add results directly to a bill or khata.' },
              { icon: Package, title: 'Inventory Management', desc: 'Auto-deduct stock on confirmed bills with low-stock alerts.' },
              { icon: BookOpen, title: 'Digital Khatabook', desc: 'Track udhaar given, payments received and shop expenses effortlessly.' },
              { icon: ClipboardList, title: 'Site Material Tracking', desc: 'Organise Needed, To Order & Purchased items across job sites.' },
              { icon: FileText, title: 'English PDF Invoices', desc: 'Turn Hindi/regional job summaries into downloadable English PDFs.' },
              { icon: Sparkles, title: 'Trade-Aware Analytics', desc: 'Date-wise sales, profit/loss & full item-level movement logs.' },
            ].map((f) => (
              <div key={f.title} className="rounded-2xl border border-[#EDE6DC] bg-white p-5 shadow-card">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
                  <f.icon className="h-5 w-5" />
                </div>
                <h3 className="mt-3.5 text-base font-bold text-[#171C34]">{f.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#475073]">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how-it-works" className="border-t border-[#EDE6DC] bg-[#171C34] py-16 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-orange-400">How It Works</p>
            <h2 className="mt-2 text-3xl font-extrabold sm:text-4xl">From Sign-Up to Hands-Free Operations in 60 Seconds</h2>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {[
              {
                step: '01',
                title: 'Sign Up',
                desc: 'Create an account with phone number or email, or jump straight in via Quick Demo Access.',
              },
              {
                step: '02',
                title: 'Customise Your Workspace',
                desc: 'Choose Shopkeeper, Wholesaler, or Field Worker, pick your trade & language, and enable needed modules.',
              },
              {
                step: '03',
                title: 'Speak and Manage',
                desc: 'Tap the floating mic anywhere. Review the editable confirmation card, tweak if needed, and save.',
              },
            ].map((s) => (
              <div key={s.step} className="rounded-3xl border border-white/10 bg-white/5 p-6">
                <span className="inline-block rounded-xl bg-orange-600 px-3 py-1 text-xs font-extrabold">{s.step}</span>
                <h3 className="mt-4 text-xl font-bold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-[#EDE6DC] bg-white py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-600 text-white">
              <Mic className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-[#171C34]">Vaani Flow</p>
              <p className="text-xs text-orange-600 font-semibold">India Runs on Voice</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-6 text-xs font-semibold text-[#475073]">
            <a href="#features" className="hover:text-orange-600">Features</a>
            <a href="#who-its-for" className="hover:text-orange-600">Who It's For</a>
            <a href="#how-it-works" className="hover:text-orange-600">How It Works</a>
            <Link to="/login" className="hover:text-orange-600">Login</Link>
            <Link to="/register" className="hover:text-orange-600">Get Started</Link>
          </div>
          <p className="text-xs text-[#646D8A]">© 2026 Vaani Flow • Built for Bharat's Businesses</p>
        </div>
      </footer>
    </div>
  );
};
