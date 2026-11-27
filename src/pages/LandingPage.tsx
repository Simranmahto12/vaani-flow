import { Link } from 'react-router-dom';
import {
  Mic,
  Calculator,
  BookOpen,
  Package,
  FileText,
  Wrench,
  GraduationCap,
  ArrowRight,
  CheckCircle2,
  Store,
  Truck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { UI_TEXT } from '../i18n/translations';
import MicControlsBar from '../components/MicControlsBar';

export default function LandingPage() {
  const { uiLang } = useAuth();
  const t = UI_TEXT[uiLang];
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
              <Mic className="h-5 w-5" />
            </div>
            <span className="text-xl font-extrabold tracking-tight text-slate-900">Vaani Flow</span>
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
            <a href="#who-its-for" className="hover:text-blue-600">Who It&apos;s For</a>
            <a href="#features" className="hover:text-blue-600">Features</a>
            <a href="#how-it-works" className="hover:text-blue-600">How It Works</a>
          </nav>

          <div className="flex items-center gap-3">
            <div className="hidden sm:block">
              <MicControlsBar />
            </div>
            <Link
              to="/auth?mode=login"
              className="rounded-lg px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              {t.login}
            </Link>
            <Link
              to="/auth?mode=register"
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
            >
              {t.getStarted} <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-6xl px-4 pb-16 pt-12 sm:px-6 lg:pt-16">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div>
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-xs font-semibold text-blue-700">
              <Sparkles className="h-3.5 w-3.5" /> {t.heroBadge}
            </div>
            <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
              {t.heroTitle}
            </h1>
            <p className="mt-4 text-lg text-slate-600">{t.heroSub}</p>
            <div className="mt-7 flex flex-wrap items-center gap-3.5">
              <Link
                to="/auth?mode=register"
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-base font-semibold text-white shadow-md hover:bg-blue-700"
              >
                <Mic className="h-5 w-5" /> {t.startVoice}
              </Link>
              <Link
                to="/auth?mode=demo"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3.5 text-base font-semibold text-slate-800 hover:bg-slate-100"
              >
                {t.tryDemo}
              </Link>
            </div>
          </div>

          {/* Interactive Voice Preview Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-200/60">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                Live Voice Engine Preview
              </div>
              <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                Hinglish → English
              </span>
            </div>

            <div className="space-y-4">
              <div className="rounded-xl bg-blue-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">You Speak</p>
                <p className="mt-1 text-base font-medium text-slate-900">
                  &ldquo;2 kilo aata 80, 250g jeera 90, Rameshwar ke udhaar mein daal do&rdquo;
                </p>
              </div>

              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                    Structured Action
                  </span>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                    Bill + Udhaar + Stock ↓
                  </span>
                </div>
                <ul className="mt-2.5 space-y-1.5 text-sm text-slate-700">
                  <li className="flex justify-between">
                    <span>Wheat Flour (Atta) × 2 kg</span>
                    <span className="font-semibold">₹80</span>
                  </li>
                  <li className="flex justify-between">
                    <span>Cumin Seeds (Jeera) × 250 g</span>
                    <span className="font-semibold">₹90</span>
                  </li>
                </ul>
                <div className="mt-3 flex items-center justify-between border-t border-emerald-200 pt-2 text-sm font-bold text-slate-900">
                  <span>Logged to Rameshwar&apos;s Khata</span>
                  <span>₹170</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Who It's For */}
      <section id="who-its-for" className="border-t border-slate-200 bg-white py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mb-10 text-center">
            <h2 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">{t.whoForTitle}</h2>
            <p className="mt-2 text-slate-600">{t.whoForSub}</p>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            {[
              { icon: Store, title: t.shopkeepers, desc: t.shopkeepersDesc },
              { icon: Truck, title: t.wholesalers, desc: t.wholesalersDesc },
              { icon: Wrench, title: t.fieldWorkers, desc: t.fieldWorkersDesc },
            ].map((card) => (
              <div key={card.title} className="rounded-2xl border border-slate-200 bg-slate-50 p-6">
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-100 text-blue-600">
                  <card.icon className="h-6 w-6" />
                </div>
                <h3 className="text-lg font-bold text-slate-900">{card.title}</h3>
                <p className="mt-1.5 text-sm text-slate-600">{card.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Core Features */}
      <section id="features" className="py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="mb-8 text-center text-2xl font-extrabold text-slate-900 sm:text-3xl">
            {t.featuresTitle}
          </h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: Mic,
                title: 'Rush-Hour Voice Billing',
                desc: 'Speak loose items and quantities in one breath — no barcode scanner or typing.',
              },
              {
                icon: Calculator,
                title: 'Voice Calculator',
                desc: 'Speak math aloud ("450 into 12 plus 300") and add results straight to bills or khata.',
              },
              {
                icon: Package,
                title: 'Voice Inventory',
                desc: 'Add, deduct, and check stock levels by voice with automatic low-stock warnings.',
              },
              {
                icon: BookOpen,
                title: 'Integrated Khatabook',
                desc: 'Track sales, udhaar, profit & loss with a Day/Date filter and item-level logs.',
              },
              {
                icon: FileText,
                title: 'Regional → English PDF Invoice',
                desc: 'Speak job charges in Hindi or regional languages and download a crisp English PDF.',
              },
              {
                icon: GraduationCap,
                title: 'Staff Onboarding & Learning',
                desc: 'New staff ask the voice agent for pricing, SOPs, and safety steps in their own language.',
              },
            ].map((f) => (
              <div key={f.title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <f.icon className="mb-3 h-6 w-6 text-blue-600" />
                <h3 className="font-bold text-slate-900">{f.title}</h3>
                <p className="mt-1 text-sm text-slate-600">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="border-t border-slate-200 bg-white py-14">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
          <h2 className="mb-8 text-2xl font-extrabold text-slate-900 sm:text-3xl">How It Works</h2>
          <div className="grid gap-6 md:grid-cols-3">
            {[
              { step: '1', title: 'Sign Up in Seconds', desc: 'Register with Phone, Email, or both.' },
              { step: '2', title: 'Speak Your Trade', desc: 'Voice Agent customizes your dashboard.' },
              { step: '3', title: 'Work Hands-Free', desc: 'Bill, track khata, sites & train staff by voice.' },
            ].map((s) => (
              <div key={s.step} className="rounded-2xl border border-slate-200 bg-slate-50 p-6">
                <div className="mx-auto mb-3 flex h-9 w-9 items-center justify-center rounded-full bg-blue-600 font-bold text-white">
                  {s.step}
                </div>
                <h3 className="font-bold text-slate-900">{s.title}</h3>
                <p className="mt-1 text-sm text-slate-600">{s.desc}</p>
              </div>
            ))}
          </div>
          <div className="mt-10">
            <Link
              to="/auth?mode=register"
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-6 py-3 text-sm font-semibold text-white hover:bg-slate-800"
            >
              <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Launch Vaani Flow Now
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-500">
        Vaani Flow — India Runs on Voice • Adaptive Multilingual Business OS
      </footer>
    </div>
  );
}
