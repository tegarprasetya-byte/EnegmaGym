import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Dumbbell, Lock, ShieldCheck, TabletSmartphone, User } from 'lucide-react';
import { useApp } from '@/context/AppContext';

export const LoginPage: React.FC = () => {
  const { db, loginAdmin, loginMemberPortal, isDemoMode } = useApp();
  const navigate = useNavigate();
  const [tab, setTab] = useState<'admin' | 'member'>('admin');
  const [email, setEmail] = useState(isDemoMode ? 'admin@enegmagym.id' : '');
  const [password, setPassword] = useState(isDemoMode ? 'enegma2026' : '');
  const [memberCode, setMemberCode] = useState('');
  const [waLast4, setWaLast4] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const res = await loginAdmin(email, password);
    setLoading(false);
    if (!res.ok) return setError(res.error || 'Gagal masuk.');
    navigate('/admin');
  };

  const handleMemberSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = loginMemberPortal(memberCode, waLast4);
    if (!res.ok) return setError(res.error || 'Gagal masuk.');
    navigate('/member');
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-midnight p-4 text-offwhite">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-limeaccent text-midnight shadow-lg">
            <Dumbbell className="h-8 w-8" />
          </div>
          <h1 className="mt-3 font-display text-4xl font-extrabold uppercase tracking-wider">
            {db.settings.gymName}
          </h1>
          <p className="mt-1 text-sm text-mutedgray">
            Sistem Manajemen Gym Modern — Absensi, Membership & Keuangan
          </p>
        </div>

        <div className="rounded-card border border-darkgray bg-charcoal p-6 shadow-2xl">
          <div className="mb-5 grid grid-cols-2 gap-1 rounded-lg bg-midnight p-1">
            <button
              type="button"
              onClick={() => { setTab('admin'); setError(''); }}
              className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition-colors ${
                tab === 'admin' ? 'bg-limeaccent text-midnight' : 'text-mutedgray hover:text-offwhite'
              }`}
            >
              <ShieldCheck className="h-4 w-4" /> Admin Gym
            </button>
            <button
              type="button"
              onClick={() => { setTab('member'); setError(''); }}
              className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition-colors ${
                tab === 'member' ? 'bg-limeaccent text-midnight' : 'text-mutedgray hover:text-offwhite'
              }`}
            >
              <User className="h-4 w-4" /> Portal Member
            </button>
          </div>

          {error && (
            <div className="mb-4 rounded-lg border border-dangerred/40 bg-dangerred/10 px-3 py-2.5 text-xs text-dangerred">
              {error}
            </div>
          )}

          {tab === 'admin' ? (
            <form onSubmit={handleAdminSubmit} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-mutedgray">Email Admin</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-darkgray bg-midnight px-3.5 py-2.5 text-sm text-offwhite focus:border-limeaccent focus:outline-none"
                  placeholder="admin@enegmagym.id"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-mutedgray">Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-darkgray bg-midnight px-3.5 py-2.5 text-sm text-offwhite focus:border-limeaccent focus:outline-none"
                  placeholder="••••••••"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-limeaccent py-2.5 text-sm font-bold text-midnight hover:opacity-90 disabled:opacity-50"
              >
                <Lock className="h-4 w-4" /> {loading ? 'Memproses...' : 'Masuk Dashboard Admin'}
              </button>
              {isDemoMode && (
                <p className="rounded-lg border border-darkgray bg-midnight px-3 py-2 text-[11px] text-mutedgray">
                  Mode Demo Lokal aktif: <strong className="text-offwhite">admin@enegmagym.id</strong> /{' '}
                  <strong className="text-offwhite">enegma2026</strong>. Hubungkan variabel{' '}
                  <code>.env.local</code> untuk Supabase produksi.
                </p>
              )}
            </form>
          ) : (
            <form onSubmit={handleMemberSubmit} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-mutedgray">ID Member (6 Digit)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={memberCode}
                  onChange={(e) => setMemberCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="w-full rounded-lg border border-darkgray bg-midnight px-3.5 py-2.5 font-mono text-sm tracking-widest text-offwhite focus:border-limeaccent focus:outline-none"
                  placeholder="102845"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-mutedgray">
                  4 Digit Terakhir Nomor WhatsApp Terdaftar
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  required
                  value={waLast4}
                  onChange={(e) => setWaLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  className="w-full rounded-lg border border-darkgray bg-midnight px-3.5 py-2.5 font-mono text-sm tracking-widest text-offwhite focus:border-limeaccent focus:outline-none"
                  placeholder="1122"
                />
              </div>
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-limeaccent py-2.5 text-sm font-bold text-midnight hover:opacity-90"
              >
                Masuk Portal Member <ArrowRight className="h-4 w-4" />
              </button>
              <p className="text-[11px] text-mutedgray">
                Aktivasi portal bersifat opsional & memerlukan persetujuan admin. Contoh demo:{' '}
                <strong className="text-offwhite">102845</strong> / <strong className="text-offwhite">1122</strong>.
              </p>
            </form>
          )}
        </div>

        <button
          onClick={() => navigate('/kiosk')}
          className="flex w-full items-center justify-center gap-2 rounded-card border border-darkgray bg-charcoal py-3 text-sm font-semibold text-offwhite hover:border-limeaccent hover:text-limeaccent transition-colors"
        >
          <TabletSmartphone className="h-4 w-4" /> Buka Halaman Absensi (Mode Kiosk Resepsionis)
        </button>
      </div>
    </div>
  );
};
