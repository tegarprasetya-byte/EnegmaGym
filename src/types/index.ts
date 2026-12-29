export type UserRole = 'admin' | 'member';

export type MembershipStatus =
  | 'active'
  | 'expiring_soon'
  | 'expiring_today'
  | 'expired'
  | 'deactivated';

export type PaymentMethod = 'cash' | 'transfer' | 'qris' | 'other';
export type PaymentStatus = 'pending' | 'succeeded' | 'cancelled' | 'refunded';

export type TransactionCategory =
  | 'new_member'
  | 'renewal'
  | 'daily_ticket'
  | 'beverage'
  | 'supplement'
  | 'other_income';

export type VisitType = 'monthly_member' | 'daily_visitor';
export type RecordMethod = 'kiosk' | 'manual_admin' | 'daily_ticket';
export type AttendanceStatus = 'valid' | 'corrected' | 'cancelled';

export interface GymSettings {
  gymName: string;
  logoUrl: string | null;
  address: string;
  whatsappNumber: string;
  operatingHours: string;
  monthlyPrice: number;
  dailyTicketPrice: number;
  durationMode: 'fixed_days' | 'calendar_month';
  monthlyDurationDays: number;
  expiryReminderDays: number[];
  waTemplateReminder: string;
  waTemplateExpired: string;
  kioskSoundEnabled: boolean;
  kioskResultDurationSec: number;
  defaultTheme: 'dark' | 'light';
}

export interface Member {
  id: string;
  memberCode: string; // 6 digit unik, mendukung angka 0 di depan
  legacyCardId?: string | null;
  fullName: string;
  whatsapp: string;
  gender?: 'Laki-laki' | 'Perempuan';
  birthDate?: string;
  address?: string;
  photoUrl?: string | null;
  joinDate: string; // YYYY-MM-DD (WIB)
  portalEnabled: boolean;
  portalStatus: 'none' | 'pending' | 'approved' | 'rejected';
  isDeactivated: boolean;
  deactivationReason?: string;
  isArchived: boolean;
  adminNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MembershipPeriod {
  id: string;
  memberId: string;
  planName: string;
  priceSnapshot: number;
  durationDaysSnapshot: number;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD (inklusif: hari terakhir aktif)
  isRenewal: boolean;
  status: 'pending' | 'active' | 'cancelled';
  createdAt: string;
}

export interface MemberWithComputed extends Member {
  activeMembershipId?: string;
  currentPlanName: string;
  membershipStartDate?: string;
  membershipEndDate?: string;
  daysRemaining: number | null;
  membershipStatus: MembershipStatus;
  totalVisits: number;
  lastVisitAt?: string;
}

export interface AttendanceRecord {
  id: string;
  memberId?: string | null;
  dailyVisitorId?: string | null;
  visitorNameSnapshot: string;
  memberCodeSnapshot?: string | null;
  visitDate: string; // YYYY-MM-DD
  checkInAt: string; // ISO timestamptz
  visitType: VisitType;
  recordMethod: RecordMethod;
  status: AttendanceStatus;
  cancelReason?: string;
  notes?: string;
  createdBy?: string;
}

export interface DailyVisitor {
  id: string;
  fullName: string;
  whatsapp?: string;
  memberId?: string | null;
  visitDate: string;
  visitTime: string;
  ticketPrice: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  convertedToMemberId?: string | null;
  notes?: string;
  createdAt: string;
}

export interface TransactionRecord {
  id: string;
  invoiceNo: string;
  idempotencyKey?: string;
  category: TransactionCategory;
  memberId?: string | null;
  membershipId?: string | null;
  dailyVisitorId?: string | null;
  customerName: string;
  description: string;
  amount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paidAt?: string;
  refundedAt?: string;
  refundReason?: string;
  createdAt: string;
}

export interface ExpenseCategory {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
}

export interface ExpenseRecord {
  id: string;
  categoryId: string;
  categoryName: string;
  title: string;
  amount: number;
  expenseDate: string; // YYYY-MM-DD
  paymentMethod: PaymentMethod;
  description?: string;
  receiptUrl?: string | null;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  recipientRole: 'admin' | 'member';
  memberId?: string | null;
  category:
    | 'member_new'
    | 'expiring_7d'
    | 'expiring_3d'
    | 'expiring_1d'
    | 'expiring_today'
    | 'expired'
    | 'payment_success'
    | 'payment_pending'
    | 'renewal_success'
    | 'daily_summary'
    | 'system';
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface KioskDevice {
  id: string;
  deviceName: string;
  locationLabel: string;
  deviceTokenPreview: string;
  tokenHash: string;
  isActive: boolean;
  lastSeenAt?: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  adminName: string;
  action: string;
  entityType: string;
  entityId?: string;
  reason?: string;
  beforeData?: Record<string, unknown> | null;
  afterData?: Record<string, unknown> | null;
  createdAt: string;
}

export interface KioskCheckInResult {
  ok: boolean;
  code:
    | 'ACTIVE'
    | 'EXPIRING_SOON'
    | 'EXPIRING_TODAY'
    | 'EXPIRED'
    | 'ALREADY_CHECKED_IN'
    | 'NOT_FOUND'
    | 'DEACTIVATED'
    | 'UNAUTHORIZED_DEVICE'
    | 'RATE_LIMITED'
    | 'OFFLINE';
  title: string;
  subtitle?: string;
  message: string;
  daysRemaining?: number;
  monthlyPrice?: number;
  dailyTicketPrice?: number;
  previousTime?: string;
  memberFirstName?: string;
}

export interface AdminUser {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: 'admin';
}
