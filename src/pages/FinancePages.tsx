import React, { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { Modal, Panel, PaymentBadge } from '@/components/ui/Components';
import {
  formatRupiah,
  formatTanggalIndo,
  formatTanggalJamWib,
  getWibTodayStr,
  PAYMENT_METHOD_LABELS,
  TX_CATEGORY_LABELS,
} from '@/utils/format';
import { expenseSchema } from '@/utils/validation';
import type { PaymentMethod, PaymentStatus, TransactionCategory } from '@/types';

export const TransactionsPage: React.FC<{ mode?: 'all' | 'income' }> = ({ mode = 'all' }) => {
  const { db, addIncomeTransaction, updateTransactionStatus } = useApp();
  const [openAdd, setOpenAdd] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');
  const [form, setForm] = useState({
    category: 'beverage' as TransactionCategory,
    customerName: '',
    description: '',
    amount: 15000,
    paymentMethod: 'cash' as PaymentMethod,
    paymentStatus: 'succeeded' as PaymentStatus,
  });

  const totals = useMemo(() => {
    const succeeded = db.transactions.filter((t) => t.paymentStatus === 'succeeded').reduce((s, t) => s + t.amount, 0);
    const refunded = db.transactions.filter((t) => t.paymentStatus === 'refunded').reduce((s, t) => s + t.amount, 0);
    const expense = db.expenses.reduce((s, e) => s + e.amount, 0);
    return { succeeded, refunded, netIncome: succeeded - refunded, expense, cashDiff: succeeded - refunded - expense };
  }, [db.transactions, db.expenses]);

  const list = db.transactions.filter((t) =>
    statusFilter === 'all' ? true : t.paymentStatus === statusFilter
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-wide">
            {mode === 'income' ? 'Pemasukan Gym' : 'Semua Transaksi'}
          </h1>
          <p className="text-sm text-mutedgray">
            Hanya transaksi Berhasil yang dihitung sebagai pemasukan; Refund mengurangi pemasukan bersih.
          </p>
        </div>
        <button onClick={() => setOpenAdd(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-limeaccent px-4 py-2 text-xs font-bold text-midnight">
          <Plus className="h-4 w-4" /> Catat Pemasukan Lainnya
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Panel className="p-4"><p className="text-xs text-mutedgray uppercase">Pemasukan Berhasil</p><p className="mt-1 font-display text-2xl font-bold text-successgreen tabular-nums">{formatRupiah(totals.succeeded)}</p></Panel>
        <Panel className="p-4"><p className="text-xs text-mutedgray uppercase">Refund</p><p className="mt-1 font-display text-2xl font-bold text-warningorange tabular-nums">-{formatRupiah(totals.refunded)}</p></Panel>
        <Panel className="p-4"><p className="text-xs text-mutedgray uppercase">Pemasukan Bersih</p><p className="mt-1 font-display text-2xl font-bold text-offwhite tabular-nums">{formatRupiah(totals.netIncome)}</p></Panel>
        <Panel className="p-4"><p className="text-xs text-mutedgray uppercase">Selisih Kas Total</p><p className="mt-1 font-display text-2xl font-bold text-limeaccent tabular-nums">{formatRupiah(totals.cashDiff)}</p></Panel>
      </div>

      <div className="flex gap-2">
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border border-darkgray bg-charcoal px-3 py-2 text-sm text-offwhite">
          <option value="all">Semua Status</option>
          <option value="succeeded">Berhasil</option>
          <option value="pending">Menunggu Pembayaran</option>
          <option value="cancelled">Dibatalkan</option>
          <option value="refunded">Dikembalikan</option>
        </select>
      </div>

      <Panel className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-darkgray bg-midnight/60 text-xs uppercase text-mutedgray">
              <tr>
                <th className="px-4 py-3">Invoice</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Pelanggan</th>
                <th className="px-4 py-3">Metode</th>
                <th className="px-4 py-3 text-right">Nominal</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-darkgray">
              {list.map((t) => (
                <tr key={t.id}>
                  <td className="px-4 py-3">
                    <p className="font-mono text-xs text-limeaccent">{t.invoiceNo}</p>
                    <p className="text-[11px] text-mutedgray">{formatTanggalJamWib(t.paidAt || t.createdAt)}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">{TX_CATEGORY_LABELS[t.category]}</td>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{t.customerName}</p>
                    <p className="text-[11px] text-mutedgray">{t.description}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">{PAYMENT_METHOD_LABELS[t.paymentMethod]}</td>
                  <td className="px-4 py-3 text-right font-bold tabular-nums">{formatRupiah(t.amount)}</td>
                  <td className="px-4 py-3"><PaymentBadge status={t.paymentStatus} /></td>
                  <td className="px-4 py-3 text-right">
                    <select
                      value={t.paymentStatus}
                      onChange={(e) => {
                        const st = e.target.value as PaymentStatus;
                        const reason = st === 'refunded' || st === 'cancelled' ? window.prompt('Alasan perubahan status:') || 'Perubahan admin' : undefined;
                        updateTransactionStatus(t.id, st, reason);
                      }}
                      className="rounded border border-darkgray bg-midnight px-2 py-1 text-xs"
                    >
                      <option value="pending">Menunggu</option>
                      <option value="succeeded">Berhasil</option>
                      <option value="cancelled">Dibatalkan</option>
                      <option value="refunded">Refund</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Modal open={openAdd} onClose={() => setOpenAdd(false)} title="Catat Pemasukan">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addIncomeTransaction({ ...form, amount: Number(form.amount), idempotencyKey: `in-${Date.now()}` });
            setOpenAdd(false);
          }}
          className="space-y-3"
        >
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as TransactionCategory })} className="w-full rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm text-offwhite">
            <option value="beverage">Penjualan Minuman</option>
            <option value="supplement">Penjualan Suplemen</option>
            <option value="other_income">Pemasukan Lainnya</option>
            <option value="daily_ticket">Tiket Harian</option>
          </select>
          <input required placeholder="Nama Pelanggan" value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} className="w-full rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm text-offwhite" />
          <input required placeholder="Keterangan (mis: 2x Air Mineral + Whey)" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm text-offwhite" />
          <input type="number" min={0} required value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} className="w-full rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm text-offwhite tabular-nums" />
          <div className="grid grid-cols-2 gap-3">
            <select value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value as PaymentMethod })} className="rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm text-offwhite">
              <option value="cash">Tunai</option>
              <option value="transfer">Transfer Bank</option>
              <option value="qris">QRIS</option>
              <option value="other">Lainnya</option>
            </select>
            <select value={form.paymentStatus} onChange={(e) => setForm({ ...form, paymentStatus: e.target.value as PaymentStatus })} className="rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm text-offwhite">
              <option value="succeeded">Berhasil</option>
              <option value="pending">Menunggu</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpenAdd(false)} className="rounded-lg border border-darkgray px-4 py-2 text-xs">Batal</button>
            <button type="submit" className="rounded-lg bg-limeaccent px-4 py-2 text-xs font-bold text-midnight">Simpan Pemasukan</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export const ExpensesPage: React.FC = () => {
  const { db, addExpense, deleteExpense } = useApp();
  const [openAdd, setOpenAdd] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    categoryId: db.expenseCategories[0]?.id || '',
    title: '',
    amount: 100000,
    expenseDate: getWibTodayStr(),
    paymentMethod: 'cash' as PaymentMethod,
    description: '',
  });

  const totalExpense = db.expenses.reduce((s, e) => s + e.amount, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-wide">Pengeluaran Gym</h1>
          <p className="text-sm text-mutedgray">Total pengeluaran tercatat: <strong className="text-dangerred tabular-nums">{formatRupiah(totalExpense)}</strong></p>
        </div>
        <button onClick={() => setOpenAdd(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-limeaccent px-4 py-2 text-xs font-bold text-midnight">
          <Plus className="h-4 w-4" /> Catat Pengeluaran
        </button>
      </div>

      <Panel className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-darkgray bg-midnight/60 text-xs uppercase text-mutedgray">
              <tr>
                <th className="px-4 py-3">Tanggal</th>
                <th className="px-4 py-3">Nama Pengeluaran</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Metode</th>
                <th className="px-4 py-3 text-right">Nominal</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-darkgray">
              {db.expenses.map((ex) => (
                <tr key={ex.id}>
                  <td className="px-4 py-3 text-xs">{formatTanggalIndo(ex.expenseDate)}</td>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{ex.title}</p>
                    <p className="text-[11px] text-mutedgray">{ex.description || '-'}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">{ex.categoryName}</td>
                  <td className="px-4 py-3 text-xs">{PAYMENT_METHOD_LABELS[ex.paymentMethod]}</td>
                  <td className="px-4 py-3 text-right font-bold text-dangerred tabular-nums">{formatRupiah(ex.amount)}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => {
                        const r = window.prompt('Alasan hapus pengeluaran:');
                        if (r) deleteExpense(ex.id, r);
                      }}
                      className="rounded-lg p-1.5 text-dangerred hover:bg-dangerred/15"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Modal open={openAdd} onClose={() => setOpenAdd(false)} title="Catat Pengeluaran Baru">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const parsed = expenseSchema.safeParse({ ...form, amount: Number(form.amount) });
            if (!parsed.success) return setError(parsed.error.issues[0]?.message || 'Input tidak valid');
            setError('');
            addExpense({ ...form, amount: Number(form.amount) });
            setOpenAdd(false);
            setForm({ ...form, title: '', description: '' });
          }}
          className="space-y-3"
        >
          {error && <p className="rounded-lg bg-dangerred/15 p-2 text-xs text-dangerred">{error}</p>}
          <select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} className="w-full rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm text-offwhite">
            {db.expenseCategories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <input required placeholder="Nama Pengeluaran" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm text-offwhite" />
          <div className="grid grid-cols-2 gap-3">
            <input type="number" min={1} required value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} className="rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm text-offwhite tabular-nums" />
            <input type="date" required value={form.expenseDate} onChange={(e) => setForm({ ...form, expenseDate: e.target.value })} className="rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm text-offwhite" />
          </div>
          <select value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value as PaymentMethod })} className="w-full rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm text-offwhite">
            <option value="cash">Tunai</option>
            <option value="transfer">Transfer Bank</option>
            <option value="qris">QRIS</option>
            <option value="other">Lainnya</option>
          </select>
          <input placeholder="Deskripsi / catatan (opsional)" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm text-offwhite" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpenAdd(false)} className="rounded-lg border border-darkgray px-4 py-2 text-xs">Batal</button>
            <button type="submit" className="rounded-lg bg-limeaccent px-4 py-2 text-xs font-bold text-midnight">Simpan Pengeluaran</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
