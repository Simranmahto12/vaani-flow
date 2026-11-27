import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, Mic, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const Navbar: React.FC = () => {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[#EDE6DC] bg-[#FFFBF5]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 text-white shadow-warm">
            <Mic className="h-5 w-5" />
          </div>
          <div>
            <span className="text-xl font-extrabold tracking-tight text-[#171C34]">Vaani Flow</span>
            <span className="hidden sm:block text-[11px] font-semibold uppercase tracking-wider text-orange-600">
              India Runs on Voice
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-7 text-sm font-semibold text-[#31395E] md:flex">
          <a href="#features" className="hover:text-orange-600 transition-colors">
            Features
          </a>
          <a href="#who-its-for" className="hover:text-orange-600 transition-colors">
            Who It's For
          </a>
          <a href="#how-it-works" className="hover:text-orange-600 transition-colors">
            How It Works
          </a>
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <Link
              to="/dashboard"
              className="rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-bold text-white shadow-warm hover:bg-orange-700 transition"
            >
              Open Dashboard
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-xl px-4 py-2 text-sm font-semibold text-[#171C34] hover:bg-orange-50 transition"
              >
                Login
              </Link>
              <Link
                to="/register"
                className="rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-bold text-white shadow-warm hover:bg-orange-700 transition"
              >
                Get Started
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label="Toggle menu"
          className="rounded-lg p-2 text-[#171C34] hover:bg-orange-50 md:hidden"
        >
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-[#EDE6DC] bg-white px-4 py-4 md:hidden">
          <div className="flex flex-col gap-3 text-sm font-semibold">
            <a href="#features" onClick={() => setOpen(false)} className="py-1.5 text-[#31395E]">
              Features
            </a>
            <a href="#who-its-for" onClick={() => setOpen(false)} className="py-1.5 text-[#31395E]">
              Who It's For
            </a>
            <a href="#how-it-works" onClick={() => setOpen(false)} className="py-1.5 text-[#31395E]">
              How It Works
            </a>
            <div className="mt-2 flex gap-2">
              <Link
                to="/login"
                onClick={() => setOpen(false)}
                className="flex-1 rounded-xl border border-[#EDE6DC] py-2.5 text-center font-semibold text-[#171C34]"
              >
                Login
              </Link>
              <Link
                to="/register"
                onClick={() => setOpen(false)}
                className="flex-1 rounded-xl bg-orange-600 py-2.5 text-center font-bold text-white"
              >
                Get Started
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
