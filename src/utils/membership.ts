import type { MembershipPeriod, MembershipStatus } from '@/types';
import { getWibTodayStr } from './format';

export function addDaysYmd(ymd: string, days: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function diffDaysYmd(laterYmd: string, earlierYmd: string): number {
  const [y1, m1, d1] = laterYmd.split('-').map(Number);
  const [y2, m2, d2] = earlierYmd.split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t1 - t2) / 86_400_000);
}

/**
 * Contoh paket 30 hari:
 * startDate = 2027-01-01 -> endDate = 2027-01-30 (kedaluwarsa mulai 2027-01-31).
 */
export function calculateEndDate(
  startDate: string,
  durationMode: 'fixed_days' | 'calendar_month',
  durationDays = 30
): string {
  if (durationMode === 'calendar_month') {
    const [y, m, d] = startDate.split('-').map(Number);
    const nextMonth = new Date(Date.UTC(y, m, d));
    nextMonth.setUTCDate(nextMonth.getUTCDate() - 1);
    return nextMonth.toISOString().slice(0, 10);
  }
  return addDaysYmd(startDate, durationDays - 1);
}

export function calculateRenewalWindow(
  existingEndDate: string | undefined,
  durationMode: 'fixed_days' | 'calendar_month',
  durationDays = 30,
  todayYmd: string = getWibTodayStr()
): { startDate: string; endDate: string; isRenewal: boolean } {
  const hasActive = Boolean(existingEndDate && existingEndDate >= todayYmd);
  const startDate = hasActive && existingEndDate ? addDaysYmd(existingEndDate, 1) : todayYmd;
  const endDate = calculateEndDate(startDate, durationMode, durationDays);
  return { startDate, endDate, isRenewal: Boolean(existingEndDate) };
}

export function computeMembershipStatus(
  isDeactivated: boolean,
  periods: MembershipPeriod[],
  todayYmd: string = getWibTodayStr()
): {
  status: MembershipStatus;
  daysRemaining: number | null;
  activePeriod?: MembershipPeriod;
} {
  const activePeriods = periods
    .filter((p) => p.status === 'active')
    .sort((a, b) => b.endDate.localeCompare(a.endDate));
  const latest = activePeriods[0];

  if (isDeactivated) {
    return {
      status: 'deactivated',
      daysRemaining: latest ? diffDaysYmd(latest.endDate, todayYmd) : null,
      activePeriod: latest,
    };
  }
  if (!latest) return { status: 'expired', daysRemaining: null };

  const rem = diffDaysYmd(latest.endDate, todayYmd);
  if (rem < 0) return { status: 'expired', daysRemaining: rem, activePeriod: latest };
  if (rem === 0) return { status: 'expiring_today', daysRemaining: 0, activePeriod: latest };
  if (rem <= 3) return { status: 'expiring_soon', daysRemaining: rem, activePeriod: latest };
  return { status: 'active', daysRemaining: rem, activePeriod: latest };
}

export const MEMBERSHIP_STATUS_META: Record<
  MembershipStatus,
  { label: string; colorClass: string; badgeClass: string }
> = {
  active: {
    label: 'Aktif',
    colorClass: 'text-successgreen',
    badgeClass: 'bg-successgreen/15 text-successgreen border-successgreen/30',
  },
  expiring_soon: {
    label: 'Hampir Berakhir',
    colorClass: 'text-warningorange',
    badgeClass: 'bg-warningorange/15 text-warningorange border-warningorange/30',
  },
  expiring_today: {
    label: 'Berakhir Hari Ini',
    colorClass: 'text-warningorange',
    badgeClass: 'bg-warningorange/25 text-warningorange border-warningorange/40',
  },
  expired: {
    label: 'Kedaluwarsa',
    colorClass: 'text-dangerred',
    badgeClass: 'bg-dangerred/15 text-dangerred border-dangerred/30',
  },
  deactivated: {
    label: 'Dinonaktifkan',
    colorClass: 'text-mutedgray',
    badgeClass: 'bg-mutedgray/20 text-mutedgray border-mutedgray/30',
  },
};

export function generateUniqueSixDigitCode(existingCodes: Set<string>): string {
  for (let i = 0; i < 2000; i++) {
    const code = Math.floor(Math.random() * 1_000_000).toString().padStart(6, '0');
    if (!existingCodes.has(code)) return code;
  }
  return Date.now().toString().slice(-6);
}
