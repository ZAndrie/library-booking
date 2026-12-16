'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Mail,
  Lock,
  ArrowLeft,
  DoorOpen,
  Laptop,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { clearClientUserCache } from '@/lib/clientDataCache';
import { useToast } from '@/frontend/components/ToastProvider';

export default function LoginView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const portalParam = searchParams.get('portal');
  const [selectedDesk, setSelectedDesk] = useState<'rooms' | 'laptops'>(
    portalParam === 'laptops' ? 'laptops' : 'rooms'
  );

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, portal: selectedDesk }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Could not sign in. Please check your email and password.');
      }

      clearClientUserCache();
      toast.success(`Signed in as ${data.user?.name || email}.`, 'Welcome Back', {
        accountId: data.user?.id || null,
      });

      const role = data.user?.role;
      if (role === 'admin' || role === 'super_admin') {
        if (portalParam === 'rooms' || portalParam === 'laptops') {
          router.push(`/${portalParam}`);
        } else {
          router.push('/dashboard');
        }
      } else {
        router.push(`/${selectedDesk}`);
      }
      router.refresh();
    } catch (err: any) {
      setError(err.message);
      toast.error(err.message || 'Sign in failed', 'Could Not Sign In', { persist: false });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F7F7F8] font-sans">
      {/* Mobile Header */}
      <div className="lg:hidden relative text-white px-5 py-4 overflow-hidden shrink-0 border-b border-black/15">
        <div className="absolute inset-0 z-0 pointer-events-none">
          <img
            src="/cjc-campus.jpg"
            alt="Cor Jesu College"
            className="w-full h-full object-cover object-[center_35%]"
          />
          <div className="absolute inset-0 bg-[#6E1010]/90" />
        </div>
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-white p-0.5 flex items-center justify-center shrink-0">
            <img
              src="/cjc-logo.png"
              alt="Cor Jesu College"
              width={36}
              height={36}
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <div className="font-semibold text-sm text-white leading-tight">Cor Jesu College</div>
            <div className="text-xs text-rose-100/80">Library Desk Sign In</div>
          </div>
        </div>
      </div>

      {/* Left Institutional Panel (Desktop) */}
      <div className="hidden lg:flex relative lg:w-5/12 xl:w-1/2 flex-col justify-between p-10 xl:p-14 overflow-hidden text-white">
        <div className="absolute inset-0 z-0 pointer-events-none">
          <img
            src="/cjc-campus.jpg"
            alt="Cor Jesu College Campus"
            className="w-full h-full object-cover object-[center_35%]"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(160deg, rgba(122, 18, 18, 0.88) 0%, rgba(62, 8, 8, 0.94) 100%)',
            }}
          />
        </div>

        <div className="relative z-10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-white p-1 flex items-center justify-center shrink-0">
            <img
              src="/cjc-logo.png"
              alt="Cor Jesu College"
              width={40}
              height={40}
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <div className="font-semibold text-sm text-white">Cor Jesu College</div>
            <div className="text-xs text-rose-100/80">
              Learning Information &amp; Resource Center
            </div>
          </div>
        </div>

        <div className="relative z-10 max-w-md my-auto space-y-3">
          <h1 className="text-3xl xl:text-4xl font-bold tracking-tight text-white leading-tight">
            Library Room &amp; Laptop Desk
          </h1>
          <p className="text-sm text-rose-100/85 leading-relaxed">
            Sign in with your library account to manage discussion room bookings and laptop loans for your shift.
          </p>
        </div>

        <div className="relative z-10 text-xs text-rose-100/70">
          Cor Jesu College, Inc. • Digos City, Davao del Sur
        </div>
      </div>

      {/* Right Sign-In Form */}
      <div className="flex-1 bg-white flex flex-col justify-between p-6 sm:p-10 lg:p-12">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Public View</span>
          </Link>
        </div>

        <div className="max-w-sm w-full mx-auto my-auto py-8">
          <div className="mb-7">
            <h2 className="text-2xl font-bold tracking-tight text-slate-950">
              Sign in to your account
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Choose the counter you are assigned to for this shift.
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 flex items-start gap-2 text-rose-800 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#8B1515]" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Today&apos;s Shift Desk
              </label>
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-lg border border-slate-200/80">
                <button
                  type="button"
                  onClick={() => setSelectedDesk('rooms')}
                  className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                    selectedDesk === 'rooms'
                      ? 'bg-white text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <DoorOpen className="w-3.5 h-3.5 text-[#8B1515]" />
                  <span>Discussion Rooms</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedDesk('laptops')}
                  className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                    selectedDesk === 'laptops'
                      ? 'bg-white text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Laptop className="w-3.5 h-3.5 text-[#8B1515]" />
                  <span>Laptop Borrowing</span>
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  required
                  autoFocus
                  autoCapitalize="none"
                  spellCheck="false"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@cjc.edu.ph"
                  className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-9 pr-10 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-600">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded text-[#8B1515] focus:ring-[#8B1515] border-slate-300"
                />
                <span>Keep me signed in</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-[#8B1515] hover:bg-[#721111] text-white font-semibold text-sm rounded-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <span>Sign In</span>
              )}
            </button>

            <p className="text-[11px] text-slate-400 text-center pt-1">
              Admins open the Overview automatically after signing in.
            </p>
          </form>
        </div>

        <div className="text-xs text-slate-400 flex items-center justify-between">
          <span>© 2026 Cor Jesu College Library</span>
          <span>Staff accounts only</span>
        </div>
      </div>
    </div>
  );
}
