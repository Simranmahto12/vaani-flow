import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { HardHat, Lock, Mail, Mic, Phone, Sparkles, Store, User } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

export const AuthPage: React.FC<{ mode: 'login' | 'register' }> = ({ mode }) => {
  const navigate = useNavigate();
  const { setUser } = useAuth();

  const [name, setName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const { user } = await api.login(identifier, password);
        setUser(user);
        navigate(user.onboardingCompleted ? '/dashboard' : '/onboarding');
      } else {
        const { user } = await api.register({ name, phone, email, password });
        setUser(user);
        navigate('/onboarding');
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemo = async (demoType: 'shopkeeper' | 'field_worker') => {
    setError('');
    setSubmitting(true);
    try {
      const { user } = await api.demoLogin(demoType);
      setUser(user);
      navigate('/dashboard');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFFBF5] px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-md">
        <Link to="/" className="mb-8 flex items-center justify-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-600 text-white shadow-warm">
            <Mic className="h-5 w-5" />
          </div>
          <div>
            <span className="text-xl font-extrabold text-[#171C34]">Vaani Flow</span>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-orange-600">
              India Runs on Voice
            </span>
          </div>
        </Link>

        {/* Quick Demo Access for Judges */}
        <div className="mb-6 rounded-2xl border border-orange-200 bg-gradient-to-br from-orange-50 to-amber-50 p-4 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-orange-700">
            <Sparkles className="h-4 w-4" /> Quick Demo Access for Judges
          </div>
          <p className="mt-1 text-xs text-[#475073]">
            One-click entry with realistic pre-seeded inventory, khatabook & field invoices.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleDemo('shopkeeper')}
              className="flex flex-col items-start rounded-xl border border-orange-200 bg-white p-3 text-left hover:border-orange-500 transition"
            >
              <Store className="h-4 w-4 text-orange-600" />
              <span className="mt-1.5 text-xs font-bold text-[#171C34]">Shopkeeper Demo</span>
              <span className="text-[11px] text-[#646D8A]">Kirana & Khata</span>
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleDemo('field_worker')}
              className="flex flex-col items-start rounded-xl border border-orange-200 bg-white p-3 text-left hover:border-orange-500 transition"
            >
              <HardHat className="h-4 w-4 text-emerald-600" />
              <span className="mt-1.5 text-xs font-bold text-[#171C34]">Field Worker Demo</span>
              <span className="text-[11px] text-[#646D8A]">AC Sites & PDFs</span>
            </button>
          </div>
        </div>

        <div className="rounded-3xl border border-[#EDE6DC] bg-white p-6 shadow-card sm:p-8">
          <h1 className="text-2xl font-extrabold text-[#171C34]">
            {mode === 'login' ? 'Sign In to Vaani Flow' : 'Create Your Free Account'}
          </h1>
          <p className="mt-1 text-sm text-[#646D8A]">
            {mode === 'login'
              ? 'Use your registered phone number or email.'
              : 'Get started in 30 seconds — voice onboarding comes next.'}
          </p>

          {error && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === 'register' && (
              <div>
                <label className="text-xs font-bold text-[#31395E]">Full Name</label>
                <div className="relative mt-1">
                  <User className="absolute left-3.5 top-3 h-4 w-4 text-[#646D8A]" />
                  <input
                    required
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Ramesh Agrawal"
                    className="w-full rounded-xl border border-[#E6DDD0] bg-[#FFFBF5] py-2.5 pl-10 pr-4 text-sm focus:border-orange-500 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {mode === 'login' ? (
              <div>
                <label className="text-xs font-bold text-[#31395E]">Phone Number or Email</label>
                <div className="relative mt-1">
                  <Phone className="absolute left-3.5 top-3 h-4 w-4 text-[#646D8A]" />
                  <input
                    required
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="9820112233 or email@domain.com"
                    className="w-full rounded-xl border border-[#E6DDD0] bg-[#FFFBF5] py-2.5 pl-10 pr-4 text-sm focus:border-orange-500 focus:outline-none"
                  />
                </div>
              </div>
            ) : (
              <>
                <div>
                  <label className="text-xs font-bold text-[#31395E]">Phone Number</label>
                  <div className="relative mt-1">
                    <Phone className="absolute left-3.5 top-3 h-4 w-4 text-[#646D8A]" />
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="10-digit mobile number"
                      className="w-full rounded-xl border border-[#E6DDD0] bg-[#FFFBF5] py-2.5 pl-10 pr-4 text-sm focus:border-orange-500 focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-bold text-[#31395E]">Email Address (optional if phone given)</label>
                  <div className="relative mt-1">
                    <Mail className="absolute left-3.5 top-3 h-4 w-4 text-[#646D8A]" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-xl border border-[#E6DDD0] bg-[#FFFBF5] py-2.5 pl-10 pr-4 text-sm focus:border-orange-500 focus:outline-none"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="text-xs font-bold text-[#31395E]">Password</label>
              <div className="relative mt-1">
                <Lock className="absolute left-3.5 top-3 h-4 w-4 text-[#646D8A]" />
                <input
                  required
                  minLength={6}
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full rounded-xl border border-[#E6DDD0] bg-[#FFFBF5] py-2.5 pl-10 pr-4 text-sm focus:border-orange-500 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-orange-600 py-3 text-sm font-bold text-white shadow-warm hover:bg-orange-700 disabled:opacity-60 transition"
            >
              {submitting ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account & Continue'}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-[#646D8A]">
            {mode === 'login' ? (
              <>
                New to Vaani Flow?{' '}
                <Link to="/register" className="font-bold text-orange-600 hover:underline">
                  Create Account
                </Link>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <Link to="/login" className="font-bold text-orange-600 hover:underline">
                  Sign In
                </Link>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
};
