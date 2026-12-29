import { z } from 'zod';

export const memberFormSchema = z.object({
  fullName: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter').max(100),
  whatsapp: z.string().trim().min(9, 'Nomor WhatsApp tidak valid').max(20),
  legacyCardId: z.string().trim().max(24).optional().or(z.literal('')),
  gender: z.enum(['Laki-laki', 'Perempuan']).optional(),
  birthDate: z.string().optional(),
  address: z.string().max(250).optional(),
  adminNotes: z.string().max(500).optional(),
});

export const dailyVisitorSchema = z.object({
  fullName: z.string().trim().min(2, 'Nama pengunjung minimal 2 karakter'),
  whatsapp: z.string().trim().max(20).optional(),
  ticketPrice: z.number().min(0, 'Harga tiket tidak boleh negatif'),
  paymentMethod: z.enum(['cash', 'transfer', 'qris', 'other']),
  paymentStatus: z.enum(['pending', 'succeeded', 'cancelled', 'refunded']),
  notes: z.string().max(300).optional(),
});

export const expenseSchema = z.object({
  title: z.string().trim().min(2, 'Nama pengeluaran wajib diisi'),
  categoryId: z.string().min(1, 'Pilih kategori pengeluaran'),
  amount: z.number().positive('Nominal pengeluaran harus lebih dari 0'),
  expenseDate: z.string().min(10, 'Tanggal wajib diisi'),
  paymentMethod: z.enum(['cash', 'transfer', 'qris', 'other']),
  description: z.string().max(400).optional(),
});

export function isValidSixDigitCode(code: string): boolean {
  return /^[0-9]{6}$/.test(code);
}
