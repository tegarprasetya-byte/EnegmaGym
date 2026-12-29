import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type {
  AdminUser,
  AttendanceRecord,
  DailyVisitor,
  ExpenseRecord,
  GymSettings,
  KioskCheckInResult,
  KioskDevice,
  Member,
  MemberWithComputed,
  PaymentMethod,
  PaymentStatus,
  TransactionCategory,
  TransactionRecord,
} from '@/types';
import { createInitialSeed, type GymDatabaseState } from '@/services/seedData';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { getWibTimeStr, getWibTodayStr } from '@/utils/format';
import {
  calculateEndDate,
  calculateRenewalWindow,
  computeMembershipStatus,
  generateUniqueSixDigitCode,
} from '@/utils/membership';

const STORAGE_KEY = 'enegmagym_db_state_v1';
const KIOSK_TOKEN_KEY = 'enegmagym_kiosk_device_token';
const ADMIN_AUTH_KEY = 'enegmagym_admin_session_demo';
const THEME_KEY = 'enegmagym_theme';

export interface ToastMessage {
  id: string;
  type: 'success' | 'warning' | 'error' | 'info';
  title: string;
  message?: string;
}

interface AppContextValue {
  isOnline: boolean;
  isDemoMode: boolean;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  adminUser: AdminUser | null;
  loginAdmin: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logoutAdmin: () => Promise<void>;
  updateAdminProfile: (name: string, phone: string) => void;
  activeMemberPortal: MemberWithComputed | null;
  loginMemberPortal: (memberCode: string, whatsappLast4: string) => { ok: boolean; error?: string };
  logoutMemberPortal: () => void;
  kioskToken: string | null;
  authorizeCurrentDeviceAsKiosk: (token: string) => { ok: boolean; error?: string };
  revokeCurrentDeviceKiosk: () => void;
  isCurrentDeviceKioskAuthorized: boolean;
  db: GymDatabaseState;
  membersComputed: MemberWithComputed[];
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  // Operasi CRUD & bisnis
  performKioskCheckIn: (rawCode: string) => Promise<KioskCheckInResult>;
  addMember: (payload: {
    fullName: string;
    whatsapp: string;
    legacyCardId?: string;
    gender?: 'Laki-laki' | 'Perempuan';
    birthDate?: string;
    address?: string;
    adminNotes?: string;
    activateNow: boolean;
    paymentMethod: PaymentMethod;
    paymentStatus: PaymentStatus;
  }) => Member;
  updateMember: (memberId: string, patch: Partial<Member>, reason?: string) => void;
  toggleMemberDeactivation: (memberId: string, deactivate: boolean, reason: string) => void;
  archiveMember: (memberId: string, archived: boolean) => void;
  approveMemberPortal: (memberId: string, status: 'approved' | 'rejected') => void;
  renewMembership: (payload: {
    memberId: string;
    paymentMethod: PaymentMethod;
    paymentStatus: PaymentStatus;
    customAmount?: number;
    idempotencyKey?: string;
    notes?: string;
  }) => { ok: boolean; duplicate?: boolean; invoiceNo?: string; endDate?: string };
  importMembersBatch: (rows: Array<{ fullName: string; whatsapp: string; legacyCardId?: string; address?: string }>) => number;
  addDailyVisitor: (payload: {
    fullName: string;
    whatsapp?: string;
    memberId?: string | null;
    ticketPrice: number;
    paymentMethod: PaymentMethod;
    paymentStatus: PaymentStatus;
    notes?: string;
    idempotencyKey?: string;
  }) => { ok: boolean; duplicate?: boolean; visitor?: DailyVisitor; transaction?: TransactionRecord };
  convertVisitorToMember: (visitorId: string, paymentMethod: PaymentMethod) => Member | null;
  addManualAttendance: (memberId: string, date: string, timeHHMM: string, notes?: string) => { ok: boolean; error?: string };
  correctAttendance: (attendanceId: string, newTimeHHMM: string, reason: string) => void;
  cancelAttendance: (attendanceId: string, reason: string) => void;
  addIncomeTransaction: (payload: {
    category: TransactionCategory;
    customerName: string;
    description: string;
    amount: number;
    paymentMethod: PaymentMethod;
    paymentStatus: PaymentStatus;
    idempotencyKey?: string;
  }) => { ok: boolean; duplicate?: boolean };
  updateTransactionStatus: (txId: string, status: PaymentStatus, reason?: string) => void;
  addExpense: (payload: {
    categoryId: string;
    title: string;
    amount: number;
    expenseDate: string;
    paymentMethod: PaymentMethod;
    description?: string;
  }) => void;
  deleteExpense: (expenseId: string, reason: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  updateSettings: (patch: Partial<GymSettings>) => void;
  addKioskDevice: (name: string, location: string) => { device: KioskDevice; rawToken: string };
  toggleKioskDevice: (id: string, isActive: boolean) => void;
  resetDemoDatabase: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function loadState(): GymDatabaseState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as GymDatabaseState;
  } catch {
    // fallback ke seed
  }
  return createInitialSeed();
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<GymDatabaseState>(() => loadState());
  const [remoteReady, setRemoteReady] = useState(!isSupabaseConfigured);
  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'light' ? 'light' : 'dark';
  });
  const [adminUser, setAdminUser] = useState<AdminUser | null>(() => {
    try {
      const s = localStorage.getItem(ADMIN_AUTH_KEY);
      return s ? (JSON.parse(s) as AdminUser) : null;
    } catch {
      return null;
    }
  });
  const [activeMemberPortalId, setActiveMemberPortalId] = useState<string | null>(() =>
    sessionStorage.getItem('enegmagym_member_portal_id')
  );
  const [kioskToken, setKioskToken] = useState<string | null>(() =>
    localStorage.getItem(KIOSK_TOKEN_KEY)
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [kioskAttemptTimestamps, setKioskAttemptTimestamps] = useState<number[]>([]);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);


  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      // ignore quota errors
    }
  }, [db]);

  // Mode Supabase menyimpan seluruh state operasional di database setelah
  // data remote selesai dimuat. localStorage hanya menjadi cache browser.
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !adminUser || !remoteReady) return;
    const client = supabase;
    let cancelled = false;
    const saveState = async () => {
      const { error } = await client
        .from('app_state')
        .upsert({ id: 1, state: db, updated_by: adminUser.id });
      if (error && !cancelled) {
        pushToast({
          type: 'error',
          title: 'Gagal menyimpan ke Supabase',
          message: error.message,
        });
      }
    };
    void saveState();
    return () => { cancelled = true; };
  }, [db, adminUser, remoteReady, pushToast]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Pulihkan sesi dan muat state operasional dari Supabase setelah admin masuk.
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    const client = supabase;
    let cancelled = false;
    const applySession = async (user: { id: string; email?: string; user_metadata?: Record<string, unknown> } | null) => {
      if (!user) {
        setAdminUser(null);
        setRemoteReady(false);
        return;
      }
      setAdminUser({
        id: user.id,
        fullName: (user.user_metadata?.full_name as string) || 'Admin EnegmaGym',
        email: user.email || '',
        phone: (user.user_metadata?.phone as string) || '',
        role: 'admin',
      });
      setRemoteReady(false);
      const { data, error } = await client
        .from('app_state')
        .select('state')
        .eq('id', 1)
        .maybeSingle();
      if (cancelled) return;
      if (error) {
        pushToast({ type: 'error', title: 'Gagal memuat data Supabase', message: error.message });
        return;
      }
      if (data?.state) {
        setDb(data.state as GymDatabaseState);
      } else {
        const initialState = createInitialSeed();
        const { error: insertError } = await client
          .from('app_state')
          .insert({ id: 1, state: initialState, updated_by: user.id });
        if (insertError) {
          pushToast({ type: 'error', title: 'Gagal menyiapkan data awal', message: insertError.message });
          return;
        }
        setDb(initialState);
      }
      setRemoteReady(true);
    };
    void client.auth.getSession().then(({ data }) => applySession(data.session?.user ?? null));
    const { data: listener } = client.auth.onAuthStateChange((_event, session) => {
      // Defer network requests until Supabase finishes its auth event lock.
      window.setTimeout(() => void applySession(session?.user ?? null), 0);
    });
    return () => {
      cancelled = true;
      listener.subscription.unsubscribe();
    };
  }, [pushToast]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const membersComputed = useMemo<MemberWithComputed[]>(() => {
    const today = getWibTodayStr();
    return db.members.map((m) => {
      const mPeriods = db.memberships.filter((ms) => ms.memberId === m.id);
      const { status, daysRemaining, activePeriod } = computeMembershipStatus(
        m.isDeactivated,
        mPeriods,
        today
      );
      const visits = db.attendance.filter(
        (a) => a.memberId === m.id && a.status !== 'cancelled'
      );
      const lastVisitAt = visits
        .map((v) => v.checkInAt)
        .sort((a, b) => b.localeCompare(a))[0];

      return {
        ...m,
        activeMembershipId: activePeriod?.id,
        currentPlanName: activePeriod?.planName || 'Belum Aktif',
        membershipStartDate: activePeriod?.startDate,
        membershipEndDate: activePeriod?.endDate,
        daysRemaining,
        membershipStatus: status,
        totalVisits: visits.length,
        lastVisitAt,
      };
    });
  }, [db.members, db.memberships, db.attendance]);

  const activeMemberPortal = useMemo(
    () => membersComputed.find((m) => m.id === activeMemberPortalId) || null,
    [membersComputed, activeMemberPortalId]
  );

  const isCurrentDeviceKioskAuthorized = useMemo(() => {
    if (!kioskToken) return false;
    return db.kioskDevices.some((d) => d.isActive && d.tokenHash === kioskToken);
  }, [kioskToken, db.kioskDevices]);

  const appendAudit = (
    draft: GymDatabaseState,
    action: string,
    entityType: string,
    entityId?: string,
    reason?: string,
    beforeData?: Record<string, unknown> | null,
    afterData?: Record<string, unknown> | null
  ) => {
    draft.auditLogs.unshift({
      id: `al-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      adminName: adminUser?.fullName || 'Admin EnegmaGym',
      action,
      entityType,
      entityId,
      reason,
      beforeData: beforeData ?? null,
      afterData: afterData ?? null,
      createdAt: new Date().toISOString(),
    });
  };

  const loginAdmin = async (email: string, password: string) => {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) return { ok: false, error: error.message };
      const u: AdminUser = {
        id: data.user.id,
        fullName: (data.user.user_metadata?.full_name as string) || 'Admin EnegmaGym',
        email: data.user.email || email,
        phone: '',
        role: 'admin',
      };
      setAdminUser(u);
      return { ok: true };
    }
    // Mode demo pengembangan lokal (tanpa kredensial Supabase asli)
    if (email.trim().toLowerCase() === 'admin@enegmagym.id' && password === 'enegma2026') {
      const u: AdminUser = {
        id: 'admin-demo-1',
        fullName: 'Admin EnegmaGym',
        email: 'admin@enegmagym.id',
        phone: '6281234567890',
        role: 'admin',
      };
      setAdminUser(u);
      localStorage.setItem(ADMIN_AUTH_KEY, JSON.stringify(u));
      return { ok: true };
    }
    return {
      ok: false,
      error: 'Email atau password tidak sesuai. (Demo: admin@enegmagym.id / enegma2026)',
    };
  };

  const logoutAdmin = async () => {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    }
    setAdminUser(null);
    localStorage.removeItem(ADMIN_AUTH_KEY);
  };

  const updateAdminProfile = (name: string, phone: string) => {
    if (!adminUser) return;
    const next = { ...adminUser, fullName: name, phone };
    setAdminUser(next);
    localStorage.setItem(ADMIN_AUTH_KEY, JSON.stringify(next));
    pushToast({ type: 'success', title: 'Profil admin diperbarui' });
  };

  const loginMemberPortal = (memberCode: string, whatsappLast4: string) => {
    const cleanCode = memberCode.replace(/\D/g, '');
    const m = membersComputed.find((x) => x.memberCode === cleanCode && !x.isArchived);
    if (!m) return { ok: false, error: 'ID member tidak ditemukan.' };
    if (!m.portalEnabled || m.portalStatus !== 'approved') {
      return {
        ok: false,
        error: 'Akun pribadi belum diaktifkan atau menunggu persetujuan admin.',
      };
    }
    if (!m.whatsapp.endsWith(whatsappLast4.trim()) || whatsappLast4.trim().length < 4) {
      return { ok: false, error: '4 digit terakhir nomor WhatsApp tidak cocok.' };
    }
    setActiveMemberPortalId(m.id);
    sessionStorage.setItem('enegmagym_member_portal_id', m.id);
    return { ok: true };
  };

  const logoutMemberPortal = () => {
    setActiveMemberPortalId(null);
    sessionStorage.removeItem('enegmagym_member_portal_id');
  };

  const authorizeCurrentDeviceAsKiosk = (token: string) => {
    const clean = token.trim();
    const match = db.kioskDevices.find((d) => d.isActive && d.tokenHash === clean);
    if (!match) {
      return { ok: false, error: 'Token perangkat kiosk tidak valid atau sudah dicabut.' };
    }
    setKioskToken(clean);
    localStorage.setItem(KIOSK_TOKEN_KEY, clean);
    pushToast({ type: 'success', title: 'Perangkat Kiosk Diotorisasi', message: match.deviceName });
    return { ok: true };
  };

  const revokeCurrentDeviceKiosk = () => {
    setKioskToken(null);
    localStorage.removeItem(KIOSK_TOKEN_KEY);
    pushToast({ type: 'info', title: 'Otorisasi perangkat kiosk dicabut' });
  };

  const performKioskCheckIn = async (rawCode: string): Promise<KioskCheckInResult> => {
    if (!isOnline) {
      return {
        ok: false,
        code: 'OFFLINE',
        title: 'Koneksi Internet Terputus',
        message: 'Absensi tidak dapat diproses saat offline agar data selalu akurat di server.',
      };
    }
    if (!isCurrentDeviceKioskAuthorized || !kioskToken) {
      return {
        ok: false,
        code: 'UNAUTHORIZED_DEVICE',
        title: 'Perangkat Belum Diotorisasi',
        message: 'Halaman absensi hanya dapat digunakan dari perangkat kiosk resmi gym.',
      };
    }

    // Rate limit client-side: maks 20 percobaan / 60 detik
    const nowMs = Date.now();
    const recent = kioskAttemptTimestamps.filter((t) => nowMs - t < 60_000);
    if (recent.length >= 20) {
      return {
        ok: false,
        code: 'RATE_LIMITED',
        title: 'Terlalu Banyak Percobaan',
        message: 'Mohon tunggu beberapa detik sebelum memasukkan ID kembali.',
      };
    }
    setKioskAttemptTimestamps([...recent, nowMs]);

    const cleanCode = rawCode.replace(/\D/g, '').trim();

    // Jika Supabase aktif, jalankan validasi 100% di sisi server melalui RPC
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('kiosk_check_in', {
        p_device_token: kioskToken,
        p_member_code: cleanCode,
      });
      if (error) {
        return {
          ok: false,
          code: 'OFFLINE',
          title: 'Gagal Menghubungi Server',
          message: 'Silakan periksa koneksi atau hubungi petugas resepsionis.',
        };
      }
      return data as KioskCheckInResult;
    }

    // Mode demo lokal (menerapkan persis 7 kondisi server)
    const today = getWibTodayStr();
    const m = membersComputed.find(
      (x) => !x.isArchived && (x.memberCode === cleanCode || x.legacyCardId === cleanCode)
    );

    if (!m) {
      return {
        ok: false,
        code: 'NOT_FOUND',
        title: 'ID member tidak ditemukan.',
        message: 'Periksa kembali ID atau hubungi petugas.',
      };
    }

    const firstName = m.fullName.trim().split(' ')[0];

    if (m.membershipStatus === 'deactivated') {
      return {
        ok: false,
        code: 'DEACTIVATED',
        title: 'Membership dinonaktifkan.',
        message: 'Silakan hubungi petugas gym.',
      };
    }

    if (m.membershipStatus === 'expired') {
      return {
        ok: false,
        code: 'EXPIRED',
        title: 'Membership Telah Berakhir',
        message:
          'Silakan lakukan perpanjangan membership atau gunakan paket harian melalui kasir.',
        monthlyPrice: db.settings.monthlyPrice,
        dailyTicketPrice: db.settings.dailyTicketPrice,
      };
    }

    const existingToday = db.attendance.find(
      (a) =>
        a.memberId === m.id &&
        a.visitDate === today &&
        a.visitType === 'monthly_member' &&
        a.status !== 'cancelled'
    );
    if (existingToday) {
      return {
        ok: false,
        code: 'ALREADY_CHECKED_IN',
        title: 'Kamu sudah melakukan absensi hari ini.',
        message: `Waktu absensi sebelumnya ${getWibTimeStr(new Date(existingToday.checkInAt))} WIB.`,
        previousTime: getWibTimeStr(new Date(existingToday.checkInAt)),
      };
    }

    const nowIso = new Date().toISOString();
    setDb((prev) => ({
      ...prev,
      attendance: [
        {
          id: `att-${Date.now()}`,
          memberId: m.id,
          visitorNameSnapshot: m.fullName,
          memberCodeSnapshot: m.memberCode,
          visitDate: today,
          checkInAt: nowIso,
          visitType: 'monthly_member',
          recordMethod: 'kiosk',
          status: 'valid',
        },
        ...prev.attendance,
      ],
      kioskDevices: prev.kioskDevices.map((d) =>
        d.tokenHash === kioskToken ? { ...d, lastSeenAt: nowIso } : d
      ),
    }));

    if (m.membershipStatus === 'expiring_today') {
      return {
        ok: true,
        code: 'EXPIRING_TODAY',
        title: 'Absensi Berhasil!',
        subtitle: 'Hari ini adalah hari terakhir membership kamu.',
        message: 'Yuk, perpanjang membership agar tetap bisa berlatih!',
        daysRemaining: 0,
        memberFirstName: firstName,
      };
    }

    if (m.membershipStatus === 'expiring_soon') {
      return {
        ok: true,
        code: 'EXPIRING_SOON',
        title: 'Absensi Berhasil!',
        subtitle: `Membership kamu akan berakhir dalam ${m.daysRemaining} hari.`,
        message: 'Silakan lakukan perpanjangan di kasir.',
        daysRemaining: m.daysRemaining ?? 0,
        memberFirstName: firstName,
      };
    }

    return {
      ok: true,
      code: 'ACTIVE',
      title: 'Absensi Berhasil!',
      subtitle: `Selamat berlatih, ${firstName}!`,
      message: `Masa aktif tersisa ${m.daysRemaining} hari.`,
      daysRemaining: m.daysRemaining ?? 0,
      memberFirstName: firstName,
    };
  };

  const addMember: AppContextValue['addMember'] = (payload) => {
    const existingCodes = new Set(db.members.map((m) => m.memberCode));
    const code = generateUniqueSixDigitCode(existingCodes);
    const today = getWibTodayStr();
    const nowIso = new Date().toISOString();
    const newMember: Member = {
      id: `m-${Date.now()}`,
      memberCode: code,
      legacyCardId: payload.legacyCardId || null,
      fullName: payload.fullName.trim(),
      whatsapp: payload.whatsapp.trim(),
      gender: payload.gender,
      birthDate: payload.birthDate,
      address: payload.address,
      joinDate: today,
      portalEnabled: false,
      portalStatus: 'none',
      isDeactivated: false,
      isArchived: false,
      adminNotes: payload.adminNotes,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    setDb((prev) => {
      const next: GymDatabaseState = structuredClone(prev);
      next.members.unshift(newMember);
      if (payload.activateNow && payload.paymentStatus === 'succeeded') {
        const endDate = calculateEndDate(
          today,
          prev.settings.durationMode,
          prev.settings.monthlyDurationDays
        );
        const msId = `ms-${Date.now()}`;
        next.memberships.unshift({
          id: msId,
          memberId: newMember.id,
          planName:
            prev.settings.durationMode === 'calendar_month'
              ? 'Membership Bulanan (1 Bulan Kalender)'
              : `Membership Bulanan (${prev.settings.monthlyDurationDays} Hari)`,
          priceSnapshot: prev.settings.monthlyPrice,
          durationDaysSnapshot: prev.settings.monthlyDurationDays,
          startDate: today,
          endDate,
          isRenewal: false,
          status: 'active',
          createdAt: nowIso,
        });
        next.transactions.unshift({
          id: `tx-${Date.now()}`,
          invoiceNo: `EG-${today.replaceAll('-', '')}-${code.slice(0, 4)}`,
          category: 'new_member',
          memberId: newMember.id,
          membershipId: msId,
          customerName: newMember.fullName,
          description: `Pendaftaran Member Baru (${today} s.d. ${endDate})`,
          amount: prev.settings.monthlyPrice,
          paymentMethod: payload.paymentMethod,
          paymentStatus: payload.paymentStatus,
          paidAt: nowIso,
          createdAt: nowIso,
        });
      }
      next.notifications.unshift({
        id: `n-${Date.now()}`,
        recipientRole: 'admin',
        memberId: newMember.id,
        category: 'member_new',
        title: 'Member Baru Terdaftar',
        message: `${newMember.fullName} terdaftar dengan ID ${newMember.memberCode}.`,
        isRead: false,
        createdAt: nowIso,
      });
      appendAudit(next, 'CREATE_MEMBER', 'members', newMember.id, 'Pendaftaran member baru', null, {
        fullName: newMember.fullName,
        memberCode: newMember.memberCode,
      });
      return next;
    });

    pushToast({
      type: 'success',
      title: 'Member Berhasil Ditambahkan',
      message: `${newMember.fullName} — ID: ${newMember.memberCode}`,
    });
    return newMember;
  };

  const updateMember: AppContextValue['updateMember'] = (memberId, patch, reason) => {
    setDb((prev) => {
      const next: GymDatabaseState = structuredClone(prev);
      const target = next.members.find((m) => m.id === memberId);
      if (!target) return prev;
      const before = { fullName: target.fullName, whatsapp: target.whatsapp };
      Object.assign(target, patch, { updatedAt: new Date().toISOString() });
      appendAudit(next, 'UPDATE_MEMBER', 'members', memberId, reason || 'Perubahan data member', before, patch as Record<string, unknown>);
      return next;
    });
    pushToast({ type: 'success', title: 'Data member diperbarui' });
  };

  const toggleMemberDeactivation = (memberId: string, deactivate: boolean, reason: string) => {
    setDb((prev) => {
      const next: GymDatabaseState = structuredClone(prev);
      const target = next.members.find((m) => m.id === memberId);
      if (!target) return prev;
      target.isDeactivated = deactivate;
      target.deactivationReason = deactivate ? reason : undefined;
      target.updatedAt = new Date().toISOString();
      appendAudit(
        next,
        deactivate ? 'DEACTIVATE_MEMBER' : 'REACTIVATE_MEMBER',
        'members',
        memberId,
        reason,
        { isDeactivated: !deactivate },
        { isDeactivated: deactivate }
      );
      return next;
    });
    pushToast({
      type: deactivate ? 'warning' : 'success',
      title: deactivate ? 'Member dinonaktifkan' : 'Member diaktifkan kembali',
    });
  };

  const archiveMember = (memberId: string, archived: boolean) => {
    setDb((prev) => {
      const next: GymDatabaseState = structuredClone(prev);
      const target = next.members.find((m) => m.id === memberId);
      if (!target) return prev;
      target.isArchived = archived;
      appendAudit(next, archived ? 'ARCHIVE_MEMBER' : 'UNARCHIVE_MEMBER', 'members', memberId);
      return next;
    });
    pushToast({ type: 'info', title: archived ? 'Member diarsipkan' : 'Member dipulihkan dari arsip' });
  };

  const approveMemberPortal = (memberId: string, status: 'approved' | 'rejected') => {
    setDb((prev) => {
      const next: GymDatabaseState = structuredClone(prev);
      const target = next.members.find((m) => m.id === memberId);
      if (!target) return prev;
      target.portalStatus = status;
      target.portalEnabled = status === 'approved';
      appendAudit(next, 'MEMBER_PORTAL_APPROVAL', 'members', memberId, `Status: ${status}`);
      return next;
    });
    pushToast({
      type: status === 'approved' ? 'success' : 'warning',
      title: status === 'approved' ? 'Akun pribadi member disetujui' : 'Permintaan akun ditolak',
    });
  };

  const renewMembership: AppContextValue['renewMembership'] = (payload) => {
    if (payload.idempotencyKey && db.transactions.some((t) => t.idempotencyKey === payload.idempotencyKey)) {
      pushToast({ type: 'warning', title: 'Transaksi ganda dicegah otomatis' });
      return { ok: true, duplicate: true };
    }
    const member = membersComputed.find((m) => m.id === payload.memberId);
    if (!member) return { ok: false };
    const today = getWibTodayStr();
    const nowIso = new Date().toISOString();
    const amount = payload.customAmount ?? db.settings.monthlyPrice;
    const win = calculateRenewalWindow(
      member.membershipEndDate,
      db.settings.durationMode,
      db.settings.monthlyDurationDays,
      today
    );
    const inv = `EG-${today.replaceAll('-', '')}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

    setDb((prev) => {
      const next: GymDatabaseState = structuredClone(prev);
      let msId: string | undefined;
      if (payload.paymentStatus === 'succeeded') {
        msId = `ms-${Date.now()}`;
        next.memberships.unshift({
          id: msId,
          memberId: member.id,
          planName:
            prev.settings.durationMode === 'calendar_month'
              ? 'Membership Bulanan (1 Bulan Kalender)'
              : `Membership Bulanan (${prev.settings.monthlyDurationDays} Hari)`,
          priceSnapshot: amount,
          durationDaysSnapshot: prev.settings.monthlyDurationDays,
          startDate: win.startDate,
          endDate: win.endDate,
          isRenewal: win.isRenewal,
          status: 'active',
          createdAt: nowIso,
        });
        next.notifications.unshift({
          id: `n-${Date.now()}`,
          recipientRole: 'member',
          memberId: member.id,
          category: 'renewal_success',
          title: 'Membership Berhasil Diperpanjang',
          message: `Membership aktif hingga ${win.endDate}.`,
          isRead: false,
          createdAt: nowIso,
        });
      }
      next.transactions.unshift({
        id: `tx-${Date.now()}`,
        invoiceNo: inv,
        idempotencyKey: payload.idempotencyKey,
        category: win.isRenewal ? 'renewal' : 'new_member',
        memberId: member.id,
        membershipId: msId,
        customerName: member.fullName,
        description: `Perpanjangan Membership (${win.startDate} s.d. ${win.endDate})`,
        amount,
        paymentMethod: payload.paymentMethod,
        paymentStatus: payload.paymentStatus,
        paidAt: payload.paymentStatus === 'succeeded' ? nowIso : undefined,
        createdAt: nowIso,
      });
      appendAudit(next, 'RENEW_MEMBERSHIP', 'memberships', msId || member.id, payload.notes, { endDate: member.membershipEndDate }, { startDate: win.startDate, endDate: win.endDate, amount, inv });
      return next;
    });

    pushToast({
      type: 'success',
      title: 'Membership Diperpanjang',
      message: `${member.fullName} aktif s.d. ${win.endDate} (${inv})`,
    });
    return { ok: true, invoiceNo: inv, endDate: win.endDate };
  };

  const importMembersBatch: AppContextValue['importMembersBatch'] = (rows) => {
    let added = 0;
    const today = getWibTodayStr();
    const nowIso = new Date().toISOString();
    setDb((prev) => {
      const next: GymDatabaseState = structuredClone(prev);
      const codes = new Set(next.members.map((m) => m.memberCode));
      rows.forEach((r) => {
        if (!r.fullName?.trim() || !r.whatsapp?.trim()) return;
        const code = generateUniqueSixDigitCode(codes);
        codes.add(code);
        next.members.unshift({
          id: `m-imp-${Date.now()}-${added}`,
          memberCode: code,
          legacyCardId: r.legacyCardId || null,
          fullName: r.fullName.trim(),
          whatsapp: r.whatsapp.trim(),
          address: r.address || '',
          joinDate: today,
          portalEnabled: false,
          portalStatus: 'none',
          isDeactivated: false,
          isArchived: false,
          createdAt: nowIso,
          updatedAt: nowIso,
        });
        added++;
      });
      appendAudit(next, 'IMPORT_MEMBERS', 'members', undefined, `Impor massal ${added} member`);
      return next;
    });
    pushToast({ type: 'success', title: `${added} data member berhasil diimpor` });
    return added;
  };

  const addDailyVisitor: AppContextValue['addDailyVisitor'] = (payload) => {
    if (payload.idempotencyKey && db.transactions.some((t) => t.idempotencyKey === payload.idempotencyKey)) {
      pushToast({ type: 'warning', title: 'Pencatatan ganda dicegah otomatis' });
      return { ok: true, duplicate: true };
    }
    const today = getWibTodayStr();
    const nowIso = new Date().toISOString();
    const visitTime = getWibTimeStr();
    const inv = `EG-H-${today.replaceAll('-', '')}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

    const visitor: DailyVisitor = {
      id: `dv-${Date.now()}`,
      fullName: payload.fullName.trim(),
      whatsapp: payload.whatsapp?.trim(),
      memberId: payload.memberId || null,
      visitDate: today,
      visitTime,
      ticketPrice: payload.ticketPrice,
      paymentMethod: payload.paymentMethod,
      paymentStatus: payload.paymentStatus,
      notes: payload.notes,
      createdAt: nowIso,
    };

    const tx: TransactionRecord = {
      id: `tx-${Date.now()}`,
      invoiceNo: inv,
      idempotencyKey: payload.idempotencyKey,
      category: 'daily_ticket',
      memberId: payload.memberId || null,
      dailyVisitorId: visitor.id,
      customerName: visitor.fullName,
      description: 'Tiket Harian Gym',
      amount: payload.ticketPrice,
      paymentMethod: payload.paymentMethod,
      paymentStatus: payload.paymentStatus,
      paidAt: payload.paymentStatus === 'succeeded' ? nowIso : undefined,
      createdAt: nowIso,
    };

    setDb((prev) => {
      const next: GymDatabaseState = structuredClone(prev);
      next.dailyVisitors.unshift(visitor);
      next.transactions.unshift(tx);
      if (payload.paymentStatus === 'succeeded') {
        next.attendance.unshift({
          id: `att-${Date.now()}`,
          memberId: payload.memberId || null,
          dailyVisitorId: visitor.id,
          visitorNameSnapshot: visitor.fullName,
          visitDate: today,
          checkInAt: nowIso,
          visitType: 'daily_visitor',
          recordMethod: 'daily_ticket',
          status: 'valid',
        });
      }
      appendAudit(next, 'CREATE_DAILY_VISITOR', 'daily_visitors', visitor.id, payload.notes, null, { nama: visitor.fullName, harga: visitor.ticketPrice, inv });
      return next;
    });

    pushToast({
      type: 'success',
      title: 'Pengunjung Harian Dicatat',
      message: `${visitor.fullName} — Bukti: ${inv}`,
    });
    return { ok: true, visitor, transaction: tx };
  };

  const convertVisitorToMember = (visitorId: string, paymentMethod: PaymentMethod) => {
    const dv = db.dailyVisitors.find((d) => d.id === visitorId);
    if (!dv) return null;
    const created = addMember({
      fullName: dv.fullName,
      whatsapp: dv.whatsapp || '6281200000000',
      activateNow: true,
      paymentMethod,
      paymentStatus: 'succeeded',
      adminNotes: `Dikonversi dari pengunjung harian (${dv.visitDate})`,
    });
    setDb((prev) => ({
      ...prev,
      dailyVisitors: prev.dailyVisitors.map((item) =>
        item.id === visitorId ? { ...item, convertedToMemberId: created.id } : item
      ),
    }));
    return created;
  };

  const addManualAttendance = (memberId: string, date: string, timeHHMM: string, notes?: string) => {
    const m = db.members.find((x) => x.id === memberId);
    if (!m) return { ok: false, error: 'Member tidak ditemukan.' };
    const dup = db.attendance.find(
      (a) => a.memberId === memberId && a.visitDate === date && a.visitType === 'monthly_member' && a.status !== 'cancelled'
    );
    if (dup) return { ok: false, error: 'Member sudah tercatat absen pada tanggal tersebut.' };
    const [hh, mm] = timeHHMM.split(':');
    const iso = `${date}T${(hh || '08').padStart(2, '0')}:${(mm || '00').padStart(2, '0')}:00+07:00`;
    setDb((prev) => {
      const next: GymDatabaseState = structuredClone(prev);
      const rec: AttendanceRecord = {
        id: `att-${Date.now()}`,
        memberId,
        visitorNameSnapshot: m.fullName,
        memberCodeSnapshot: m.memberCode,
        visitDate: date,
        checkInAt: iso,
        visitType: 'monthly_member',
        recordMethod: 'manual_admin',
        status: 'valid',
        notes,
        createdBy: adminUser?.fullName,
      };
      next.attendance.unshift(rec);
      appendAudit(next, 'MANUAL_ATTENDANCE', 'attendance', rec.id, notes || 'Tambah absensi manual admin');
      return next;
    });
    pushToast({ type: 'success', title: 'Absensi manual disimpan' });
    return { ok: true };
  };

  const correctAttendance = (attendanceId: string, newTimeHHMM: string, reason: string) => {
    setDb((prev) => {
      const next: GymDatabaseState = structuredClone(prev);
      const target = next.attendance.find((a) => a.id === attendanceId);
      if (!target) return prev;
      const before = { checkInAt: target.checkInAt, status: target.status };
      const [hh, mm] = newTimeHHMM.split(':');
      target.checkInAt = `${target.visitDate}T${(hh || '08').padStart(2, '0')}:${(mm || '00').padStart(2, '0')}:00+07:00`;
      target.status = 'corrected';
      target.notes = reason;
      appendAudit(next, 'CORRECT_ATTENDANCE', 'attendance', attendanceId, reason, before, { checkInAt: target.checkInAt, status: 'corrected' });
      return next;
    });
    pushToast({ type: 'success', title: 'Absensi dikoreksi & tercatat di Log Aktivitas' });
  };

  const cancelAttendance = (attendanceId: string, reason: string) => {
    setDb((prev) => {
      const next: GymDatabaseState = structuredClone(prev);
      const target = next.attendance.find((a) => a.id === attendanceId);
      if (!target) return prev;
      const before = { status: target.status };
      target.status = 'cancelled';
      target.cancelReason = reason;
      appendAudit(next, 'CANCEL_ATTENDANCE', 'attendance', attendanceId, reason, before, { status: 'cancelled' });
      return next;
    });
    pushToast({ type: 'warning', title: 'Absensi dibatalkan & tercatat di Log Aktivitas' });
  };

  const addIncomeTransaction: AppContextValue['addIncomeTransaction'] = (payload) => {
    if (payload.idempotencyKey && db.transactions.some((t) => t.idempotencyKey === payload.idempotencyKey)) {
      return { ok: true, duplicate: true };
    }
    const today = getWibTodayStr();
    const nowIso = new Date().toISOString();
    const inv = `EG-IN-${today.replaceAll('-', '')}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    setDb((prev) => {
      const next: GymDatabaseState = structuredClone(prev);
      next.transactions.unshift({
        id: `tx-${Date.now()}`,
        invoiceNo: inv,
        idempotencyKey: payload.idempotencyKey,
        category: payload.category,
        customerName: payload.customerName,
        description: payload.description,
        amount: payload.amount,
        paymentMethod: payload.paymentMethod,
        paymentStatus: payload.paymentStatus,
        paidAt: payload.paymentStatus === 'succeeded' ? nowIso : undefined,
        createdAt: nowIso,
      });
      appendAudit(next, 'CREATE_INCOME_TX', 'transactions', inv, payload.description, null, { amount: payload.amount });
      return next;
    });
    pushToast({ type: 'success', title: 'Transaksi pemasukan dicatat', message: inv });
    return { ok: true };
  };

  const updateTransactionStatus = (txId: string, status: PaymentStatus, reason?: string) => {
    setDb((prev) => {
      const next: GymDatabaseState = structuredClone(prev);
      const tx = next.transactions.find((t) => t.id === txId);
      if (!tx) return prev;
      const before = { paymentStatus: tx.paymentStatus };
      tx.paymentStatus = status;
      if (status === 'succeeded' && !tx.paidAt) tx.paidAt = new Date().toISOString();
      if (status === 'refunded') {
        tx.refundedAt = new Date().toISOString();
        tx.refundReason = reason;
      }
      appendAudit(next, 'UPDATE_TX_STATUS', 'transactions', tx.invoiceNo, reason, before, { paymentStatus: status });
      return next;
    });
    pushToast({ type: 'info', title: 'Status transaksi diperbarui' });
  };

  const addExpense: AppContextValue['addExpense'] = (payload) => {
    const cat = db.expenseCategories.find((c) => c.id === payload.categoryId);
    setDb((prev) => {
      const next: GymDatabaseState = structuredClone(prev);
      const exp: ExpenseRecord = {
        id: `ex-${Date.now()}`,
        categoryId: payload.categoryId,
        categoryName: cat?.name || 'Pengeluaran Lainnya',
        title: payload.title,
        amount: payload.amount,
        expenseDate: payload.expenseDate,
        paymentMethod: payload.paymentMethod,
        description: payload.description,
        createdAt: new Date().toISOString(),
      };
      next.expenses.unshift(exp);
      appendAudit(next, 'CREATE_EXPENSE', 'expenses', exp.id, payload.title, null, { amount: payload.amount, category: exp.categoryName });
      return next;
    });
    pushToast({ type: 'success', title: 'Pengeluaran dicatat' });
  };

  const deleteExpense = (expenseId: string, reason: string) => {
    setDb((prev) => {
      const next: GymDatabaseState = structuredClone(prev);
      const ex = next.expenses.find((e) => e.id === expenseId);
      next.expenses = next.expenses.filter((e) => e.id !== expenseId);
      appendAudit(next, 'DELETE_EXPENSE', 'expenses', expenseId, reason, ex ? { title: ex.title, amount: ex.amount } : null, null);
      return next;
    });
    pushToast({ type: 'warning', title: 'Data pengeluaran dihapus' });
  };

  const markNotificationRead = (id: string) => {
    setDb((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
    }));
  };

  const markAllNotificationsRead = () => {
    setDb((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, isRead: true })),
    }));
    pushToast({ type: 'info', title: 'Semua notifikasi ditandai sudah dibaca' });
  };

  const updateSettings = (patch: Partial<GymSettings>) => {
    setDb((prev) => {
      const next: GymDatabaseState = structuredClone(prev);
      const before = { monthlyPrice: prev.settings.monthlyPrice, dailyTicketPrice: prev.settings.dailyTicketPrice };
      next.settings = { ...next.settings, ...patch };
      appendAudit(next, 'UPDATE_SETTINGS', 'gym_settings', '1', 'Pembaruan pengaturan sistem', before, patch as Record<string, unknown>);
      return next;
    });
    pushToast({ type: 'success', title: 'Pengaturan berhasil disimpan' });
  };

  const addKioskDevice = (name: string, location: string) => {
    const rawToken = `ENEGMA-K-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const dev: KioskDevice = {
      id: `kd-${Date.now()}`,
      deviceName: name,
      locationLabel: location,
      deviceTokenPreview: `${rawToken.slice(0, 8)}••••${rawToken.slice(-2)}`,
      tokenHash: rawToken,
      isActive: true,
      createdAt: new Date().toISOString(),
    };
    setDb((prev) => {
      const next: GymDatabaseState = structuredClone(prev);
      next.kioskDevices.unshift(dev);
      appendAudit(next, 'AUTHORIZE_KIOSK', 'kiosk_devices', dev.id, `Otorisasi perangkat ${name}`);
      return next;
    });
    pushToast({ type: 'success', title: 'Perangkat kiosk ditambahkan' });
    return { device: dev, rawToken };
  };

  const toggleKioskDevice = (id: string, isActive: boolean) => {
    setDb((prev) => ({
      ...prev,
      kioskDevices: prev.kioskDevices.map((d) => (d.id === id ? { ...d, isActive } : d)),
    }));
    pushToast({ type: 'info', title: isActive ? 'Perangkat kiosk diaktifkan' : 'Perangkat kiosk dinonaktifkan' });
  };

  const resetDemoDatabase = () => {
    const fresh = createInitialSeed();
    setDb(fresh);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    pushToast({ type: 'info', title: 'Data demo dikembalikan ke kondisi awal' });
  };

  return (
    <AppContext.Provider
      value={{
        isOnline,
        isDemoMode: !isSupabaseConfigured,
        theme,
        toggleTheme,
        adminUser,
        loginAdmin,
        logoutAdmin,
        updateAdminProfile,
        activeMemberPortal,
        loginMemberPortal,
        logoutMemberPortal,
        kioskToken,
        authorizeCurrentDeviceAsKiosk,
        revokeCurrentDeviceKiosk,
        isCurrentDeviceKioskAuthorized,
        db,
        membersComputed,
        toasts,
        pushToast,
        dismissToast,
        performKioskCheckIn,
        addMember,
        updateMember,
        toggleMemberDeactivation,
        archiveMember,
        approveMemberPortal,
        renewMembership,
        importMembersBatch,
        addDailyVisitor,
        convertVisitorToMember,
        addManualAttendance,
        correctAttendance,
        cancelAttendance,
        addIncomeTransaction,
        updateTransactionStatus,
        addExpense,
        deleteExpense,
        markNotificationRead,
        markAllNotificationsRead,
        updateSettings,
        addKioskDevice,
        toggleKioskDevice,
        resetDemoDatabase,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp harus digunakan di dalam AppProvider');
  return ctx;
}
