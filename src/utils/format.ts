export const WIB_TIMEZONE = 'Asia/Jakarta';

export function formatRupiah(amount: number): string {
  const num = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(num).replace(/\s/g, '');
}

export function getWibTodayStr(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: WIB_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const y = parts.find((p) => p.type === 'year')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  const d = parts.find((p) => p.type === 'day')?.value;
  return `${y}-${m}-${d}`;
}

export function getWibTimeStr(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: WIB_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
    .format(date)
    .replace(':', '.');
}

export function formatTanggalIndo(dateStr?: string | null): string {
  if (!dateStr) return '-';
  const d = dateStr.length === 10 ? new Date(`${dateStr}T12:00:00+07:00`) : new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: WIB_TIMEZONE,
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(d);
}

export function formatTanggalSingkat(dateStr?: string | null): string {
  if (!dateStr) return '-';
  const d = dateStr.length === 10 ? new Date(`${dateStr}T12:00:00+07:00`) : new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: WIB_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function formatTanggalJamWib(isoStr?: string | null): string {
  if (!isoStr) return '-';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return isoStr;
  const tgl = new Intl.DateTimeFormat('id-ID', {
    timeZone: WIB_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
  const jam = getWibTimeStr(d);
  return `${tgl}, ${jam} WIB`;
}

export function sanitizeWhatsapp(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

export function buildWhatsappLink(phone: string, message: string): string {
  const clean = sanitizeWhatsapp(phone);
  return `https://wa.me/${clean}?text=${encodeURIComponent(message)}`;
}

export function applyWaTemplate(
  template: string,
  vars: {
    nama: string;
    gym: string;
    tanggal_berakhir: string;
    harga_bulanan: number;
    harga_harian: number;
  }
): string {
  return template
    .replaceAll('{{nama}}', vars.nama)
    .replaceAll('{{gym}}', vars.gym)
    .replaceAll('{{tanggal_berakhir}}', vars.tanggal_berakhir)
    .replaceAll('{{harga_bulanan}}', formatRupiah(vars.harga_bulanan))
    .replaceAll('{{harga_harian}}', formatRupiah(vars.harga_harian));
}

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cash: 'Tunai',
  transfer: 'Transfer Bank',
  qris: 'QRIS',
  other: 'Lainnya',
};

export const PAYMENT_STATUS_LABELS: Record<string, string> = {
  pending: 'Menunggu Pembayaran',
  succeeded: 'Berhasil',
  cancelled: 'Dibatalkan',
  refunded: 'Dikembalikan',
};

export const TX_CATEGORY_LABELS: Record<string, string> = {
  new_member: 'Pendaftaran Member Baru',
  renewal: 'Perpanjangan Membership',
  daily_ticket: 'Tiket Harian',
  beverage: 'Penjualan Minuman',
  supplement: 'Penjualan Suplemen',
  other_income: 'Pemasukan Lainnya',
};
