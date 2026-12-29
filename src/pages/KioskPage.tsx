import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  Delete,
  Dumbbell,
  KeyRound,
  Maximize2,
  Minimize2,
  ShieldAlert,
  Wifi,
  WifiOff,
  XCircle,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import type { KioskCheckInResult } from '@/types';
import { formatRupiah, WIB_TIMEZONE } from '@/utils/format';
import { playCheckInChime } from '@/utils/audio';

export const KioskPage: React.FC = () => {
  const {
    db,
    isOnline,
    isCurrentDeviceKioskAuthorized,
    authorizeCurrentDeviceAsKiosk,
    performKioskCheckIn,
  } = useApp();

  const [now, setNow] = useState(() => new Date());
  const [inputCode, setInputCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<KioskCheckInResult | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [deviceTokenInput, setDeviceTokenInput] = useState('');
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  // Auto-reset setelah menampilkan hasil absensi
  useEffect(() => {
    if (!result) return;
    const ms = (db.settings.kioskResultDurationSec || 4) * 1000;
    const timer = setTimeout(() => {
      setResult(null);
      setInputCode('');
    }, ms);
    return () => clearTimeout(timer);
  }, [result, db.settings.kioskResultDurationSec]);

  const handleSubmit = useCallback(async () => {
    if (!inputCode.trim() || submitting || result) return;
    setSubmitting(true);
    const res = await performKioskCheckIn(inputCode);
    setSubmitting(false);
    setResult(res);

    if (db.settings.kioskSoundEnabled) {
      if (res.code === 'ACTIVE') playCheckInChime('success');
      else if (res.code === 'EXPIRING_SOON' || res.code === 'EXPIRING_TODAY') playCheckInChime('warning');
      else playCheckInChime('error');
    }
  }, [inputCode, submitting, result, performKioskCheckIn, db.settings.kioskSoundEnabled]);

  const handleDigit = useCallback(
    (d: string) => {
      if (result) return;
      setInputCode((prev) => (prev.length < 10 ? prev + d : prev));
    },
    [result]
  );

  const handleDelete = useCallback(() => {
    if (result) return;
    setInputCode((prev) => prev.slice(0, -1));
  }, [result]);

  // Dukungan keyboard fisik + Enter
  useEffect(() => {
    if (!isCurrentDeviceKioskAuthorized) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (result) return;
      if (/^[0-9]$/.test(e.key)) handleDigit(e.key);
      else if (e.key === 'Backspace') handleDelete();
      else if (e.key === 'Escape') setInputCode('');
      else if (e.key === 'Enter') handleSubmit();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isCurrentDeviceKioskAuthorized, result, handleDigit, handleDelete, handleSubmit]);

  const toggleFullscreen = async () => {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen?.().catch(() => undefined);
    } else {
      await document.exitFullscreen?.().catch(() => undefined);
    }
  };

  const timeStr = new Intl.DateTimeFormat('id-ID', {
    timeZone: WIB_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
    .format(now)
    .replaceAll(':', '.');

  const dateStr = new Intl.DateTimeFormat('id-ID', {
    timeZone: WIB_TIMEZONE,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(now);

  // Layar otorisasi perangkat kiosk (memisahkan sesi kiosk dari publik & admin)
  if (!isCurrentDeviceKioskAuthorized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-midnight p-6 text-offwhite">
        <div className="w-full max-w-md rounded-card border border-darkgray bg-charcoal p-6 text-center shadow-2xl">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-warningorange/15 text-warningorange border border-warningorange/30">
            <KeyRound className="h-7 w-7" />
          </div>
          <h1 className="font-display text-3xl font-bold uppercase tracking-wide">
            Otorisasi Perangkat Kiosk
          </h1>
          <p className="mt-2 text-sm text-mutedgray">
            Halaman absensi hanya dapat diakses dari perangkat resmi yang telah diotorisasi oleh admin gym.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const res = authorizeCurrentDeviceAsKiosk(deviceTokenInput);
              if (!res.ok) setAuthError(res.error || 'Token tidak valid');
              else setAuthError('');
            }}
            className="mt-5 space-y-3 text-left"
          >
            <input
              type="text"
              value={deviceTokenInput}
              onChange={(e) => setDeviceTokenInput(e.target.value)}
              placeholder="Masukkan Token Perangkat Kiosk"
              className="w-full rounded-lg border border-darkgray bg-midnight px-3.5 py-2.5 font-mono text-sm text-offwhite focus:border-limeaccent focus:outline-none"
              required
            />
            {authError && <p className="text-xs text-dangerred">{authError}</p>}
            <button
              type="submit"
              className="w-full rounded-lg bg-limeaccent py-2.5 text-sm font-bold text-midnight hover:opacity-90"
            >
              Aktifkan Mode Kiosk
            </button>
          </form>
          <p className="mt-4 rounded-lg border border-darkgray bg-midnight p-2.5 text-[11px] text-mutedgray">
            Token Demo Resepsionis: <code className="text-limeaccent">ENEGMA-KIOSK-DEMO-01</code>
          </p>
        </div>
      </div>
    );
  }

  const resultVisual = () => {
    if (!result) return null;
    if (result.code === 'ACTIVE') {
      return {
        border: 'border-successgreen',
        bg: 'bg-successgreen/10',
        text: 'text-successgreen',
        icon: <CheckCircle2 className="h-20 w-20 text-successgreen" />,
      };
    }
    if (result.code === 'EXPIRING_SOON' || result.code === 'EXPIRING_TODAY') {
      return {
        border: 'border-warningorange',
        bg: 'bg-warningorange/10',
        text: 'text-warningorange',
        icon: <AlertTriangle className="h-20 w-20 text-warningorange" />,
      };
    }
    if (result.code === 'DEACTIVATED' || result.code === 'UNAUTHORIZED_DEVICE') {
      return {
        border: 'border-mutedgray',
        bg: 'bg-darkgray/50',
        text: 'text-offwhite',
        icon: <ShieldAlert className="h-20 w-20 text-dangerred" />,
      };
    }
    return {
      border: 'border-dangerred',
      bg: 'bg-dangerred/10',
      text: 'text-dangerred',
      icon: <XCircle className="h-20 w-20 text-dangerred" />,
    };
  };

  const rv = resultVisual();

  return (
    <div className="flex min-h-screen flex-col justify-between bg-midnight text-offwhite select-none">
      {/* Header minimal kiosk */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-darkgray px-5 py-4 lg:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-limeaccent text-midnight">
            <Dumbbell className="h-6 w-6" />
          </div>
          <div>
            <p className="font-display text-2xl font-extrabold uppercase tracking-wider leading-none">
              {db.settings.gymName}
            </p>
            <p className="text-[11px] uppercase tracking-[0.2em] text-mutedgray">Self Check-In Kiosk</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="font-display text-3xl font-bold leading-none tabular-nums text-limeaccent">
              {timeStr} WIB
            </p>
            <p className="mt-0.5 text-xs text-mutedgray">{dateStr}</p>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${
              isOnline
                ? 'border-successgreen/40 bg-successgreen/15 text-successgreen'
                : 'border-dangerred/40 bg-dangerred/15 text-dangerred'
            }`}
          >
            {isOnline ? <Wifi className="h-4 w-4" /> : <WifiOff className="h-4 w-4" />}
            {isOnline ? 'Terhubung' : 'Offline'}
          </span>

          <button
            onClick={toggleFullscreen}
            className="rounded-lg border border-darkgray bg-charcoal p-2.5 text-mutedgray hover:text-offwhite"
            title="Mode Fullscreen"
          >
            {isFullscreen ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}
          </button>
        </div>
      </header>

      {/* Body utama */}
      <main className="flex flex-1 items-center justify-center p-4 lg:p-8">
        <AnimatePresence mode="wait">
          {!result ? (
            <motion.div
              key="kiosk-input"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="w-full max-w-md space-y-6 text-center"
            >
              <div>
                <h1 className="font-display text-5xl sm:text-6xl font-extrabold uppercase tracking-wide">
                  Selamat Datang
                </h1>
                <p className="mt-1.5 text-sm text-mutedgray">
                  Masukkan 6 digit ID member kamu untuk absensi
                </p>
              </div>

              {!isOnline && (
                <div className="rounded-card border border-dangerred/40 bg-dangerred/15 px-4 py-3 text-sm font-medium text-dangerred">
                  Koneksi internet terputus. Absensi ditunda hingga koneksi kembali online.
                </div>
              )}

              {/* Display ID */}
              <div className="rounded-card border-2 border-darkgray bg-charcoal px-5 py-5">
                <p className="font-mono text-5xl font-bold tracking-[0.22em] text-limeaccent tabular-nums min-h-[56px] flex items-center justify-center">
                  {inputCode ? inputCode : <span className="text-darkgray">••••••</span>}
                </p>
              </div>

              {/* Virtual Numeric Keypad */}
              <div className="grid grid-cols-3 gap-3">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                  <button
                    key={digit}
                    type="button"
                    onClick={() => handleDigit(digit)}
                    className="h-16 rounded-card border border-darkgray bg-charcoal font-display text-3xl font-bold text-offwhite transition active:scale-95 hover:border-limeaccent/60 hover:bg-darkgray"
                  >
                    {digit}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setInputCode('')}
                  className="h-16 rounded-card border border-darkgray bg-charcoal text-xs font-bold uppercase tracking-wider text-mutedgray active:scale-95 hover:text-offwhite"
                >
                  Reset
                </button>
                <button
                  type="button"
                  onClick={() => handleDigit('0')}
                  className="h-16 rounded-card border border-darkgray bg-charcoal font-display text-3xl font-bold text-offwhite transition active:scale-95 hover:border-limeaccent/60 hover:bg-darkgray"
                >
                  0
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  className="flex h-16 items-center justify-center gap-1.5 rounded-card border border-darkgray bg-charcoal text-sm font-semibold text-warningorange active:scale-95 hover:bg-darkgray"
                  aria-label="Hapus"
                >
                  <Delete className="h-6 w-6" />
                </button>
              </div>

              <button
                type="button"
                disabled={!inputCode || submitting || !isOnline}
                onClick={handleSubmit}
                className="w-full rounded-card bg-limeaccent py-4 font-display text-2xl font-extrabold uppercase tracking-wider text-midnight transition active:scale-[0.99] hover:opacity-95 disabled:opacity-40"
              >
                {submitting ? 'Memvalidasi...' : 'Absen Sekarang'}
              </button>
            </motion.div>
          ) : (
            <motion.div
              key="kiosk-result"
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className={`w-full max-w-xl rounded-2xl border-2 ${rv?.border} ${rv?.bg} p-8 text-center shadow-2xl`}
            >
              <div className="mx-auto mb-4 flex justify-center">{rv?.icon}</div>
              <h2 className={`font-display text-4xl sm:text-5xl font-extrabold uppercase ${rv?.text}`}>
                {result.title}
              </h2>
              {result.subtitle && (
                <p className="mt-3 text-xl sm:text-2xl font-semibold text-offwhite">{result.subtitle}</p>
              )}
              <p className="mt-2 text-base text-offwhite/85">{result.message}</p>

              {result.code === 'EXPIRED' && (
                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                  <div className="rounded-xl border border-darkgray bg-charcoal p-4">
                    <p className="text-xs uppercase tracking-wider text-mutedgray">Paket Bulanan</p>
                    <p className="mt-1 font-display text-3xl font-bold text-limeaccent tabular-nums">
                      {formatRupiah(result.monthlyPrice ?? db.settings.monthlyPrice)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-darkgray bg-charcoal p-4">
                    <p className="text-xs uppercase tracking-wider text-mutedgray">Tiket Harian</p>
                    <p className="mt-1 font-display text-3xl font-bold text-offwhite tabular-nums">
                      {formatRupiah(result.dailyTicketPrice ?? db.settings.dailyTicketPrice)}
                    </p>
                  </div>
                </div>
              )}

              <p className="mt-6 text-xs text-mutedgray">
                Layar otomatis kembali dalam {db.settings.kioskResultDurationSec} detik...
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <footer className="border-t border-darkgray px-5 py-3 text-center text-[11px] text-mutedgray">
        Privasi terjaga — Halaman absensi tidak menampilkan nomor telepon, alamat, maupun riwayat pembayaran.
      </footer>
    </div>
  );
};
