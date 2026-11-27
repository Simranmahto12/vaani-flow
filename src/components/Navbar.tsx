import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Mic, Settings, LogOut, Cpu, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import MicControlsBar from './MicControlsBar';
import { UI_TEXT } from '../i18n/translations';

export default function Navbar({
  ollamaOnline,
  ollamaModel,
}: {
  ollamaOnline?: boolean;
  ollamaModel?: string | null;
}) {
  const { user, logout, uiLang } = useAuth();
  const t = UI_TEXT[uiLang];
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks =
    user?.role === 'field_worker'
      ? [
          { to: '/dashboard', label: t.home },
          { to: '/sites', label: t.sites },
          { to: '/invoices', label: t.invoices },
          { to: '/learning', label: t.learning },
          { to: '/settings', label: t.settings },
        ]
      : [
          { to: '/dashboard', label: t.home },
          { to: '/billing', label: t.billing },
          { to: '/inventory', label: t.inventory },
          { to: '/khatabook', label: t.khatabook },
          { to: '/invoices', label: t.invoices },
          { to: '/learning', label: t.learning },
          { to: '/settings', label: t.settings },
        ];

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <Link to="/dashboard" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
              <Mic className="h-4 w-4" />
            </div>
            <span className="text-lg font-extrabold text-slate-900">Vaani Flow</span>
          </Link>

          {/* Desktop Top Nav Links */}
          <nav className="ml-4 hidden items-center gap-1 lg:flex">
            {navLinks.map((item) => {
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Desktop Right Controls */}
        <div className="hidden items-center gap-2.5 lg:flex">
          <MicControlsBar />
          {ollamaOnline !== undefined && (
            <div
              title={ollamaOnline ? `Ollama (${ollamaModel})` : 'Fallback Engine'}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
                ollamaOnline ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
              }`}
            >
              <Cpu className="h-3.5 w-3.5" />
              {ollamaOnline ? ollamaModel || 'Ollama' : 'Fallback'}
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              logout();
              navigate('/');
            }}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-red-50 hover:text-red-600"
          >
            <LogOut className="h-3.5 w-3.5" />
            {t.logout}
          </button>
        </div>

        {/* Mobile Hamburger Button */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle menu"
          className="inline-flex items-center justify-center rounded-xl border border-slate-200 p-2 text-slate-700 hover:bg-slate-100 lg:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Hamburger Drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 lg:hidden">
          <div className="mb-4">
            <MicControlsBar />
          </div>
          <nav className="grid gap-1.5">
            {navLinks.map((item) => {
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={`rounded-xl px-3.5 py-2.5 text-sm font-semibold ${
                    active ? 'bg-blue-600 text-white' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                logout();
                navigate('/');
              }}
              className="mt-2 flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold text-red-600 hover:bg-red-50"
            >
              <LogOut className="h-4 w-4" /> {t.logout}
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
