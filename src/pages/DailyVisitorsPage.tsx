import React, { useState } from 'react';
import { ArrowRightCircle, Plus, Printer, Receipt } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { Modal, Panel, PaymentBadge } from '@/components/ui/Components';
import {
  formatRupiah,
  formatTanggalIndo,
  PAYMENT_METHOD_LABELS,
} from '@/utils/format';
import { dailyVisitorSchema } from '@/utils/validation';
import type { PaymentMethod, PaymentStatus, TransactionRecord } from '@/types';

export const DailyVisitorsPage: React.FC = () => {
  const { db, membersComputed, addDailyVisitor, convertVisitorToMember } = useApp();
  const [openAdd, setOpenAdd] = useState(false);
  const [receiptTx, setReceiptTx] = useState<TransactionRecord | null>(null);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    fullName: '',
    whatsapp: '',
    memberId: '',
    ticketPrice: db.settings.dailyTicketPrice,
    paymentMethod: 'cash' as PaymentMethod,
    paymentStatus: 'succeeded' as PaymentStatus,
    notes: '',
  });

  const expiredMembers = membersComputed.filter((m) => !m.isArchived && m.membershipStatus === 'expired');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = dailyVisitorSchema.safeParse({
      fullName: form.fullName,
      whatsapp: form.whatsapp || undefined,
      ticketPrice: Number(form.ticketPrice),
      paymentMethod: form.paymentMethod,
      paymentStatus: form.paymentStatus,
      notes: form.notes || undefined,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Periksa kembali data pengunjung.');
      return;
    }
    setError('');
    const res = addDailyVisitor({
      fullName: form.fullName,
      whatsapp: form.whatsapp || undefined,
      memberId: form.memberId || null,
      ticketPrice: Number(form.ticketPrice),
      paymentMethod: form.paymentMethod,
      paymentStatus: form.paymentStatus,
      notes: form.notes || undefined,
      idempotencyKey: `dv-${Date.now()}`,
    });
    setOpenAdd(false);
    if (res.transaction) setReceiptTx(res.transaction);
    setForm({
      fullName: '',
      whatsapp: '',
      memberId: '',
      ticketPrice: db.settings.dailyTicketPrice,
      paymentMethod: 'cash',
      paymentStatus: 'succeeded',
      notes: '',
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-wide">
            Pengunjung Harian
          </h1>
          <p className="text-sm text-mutedgray">
            Tiket default {formatRupiah(db.settings.dailyTicketPrice)}. Otomatis mencatat transaksi, kunjungan, & bukti pembayaran.
          </p>
        </div>
        <button
          onClick={() => {
            setForm((f) => ({ ...f, ticketPrice: db.settings.dailyTicketPrice }));
            setOpenAdd(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-limeaccent px-4 py-2 text-xs font-bold text-midnight hover:opacity-90"
        >
          <Plus className="h-4 w-4" /> Catat Tiket Harian
        </button>
      </div>

      <Panel className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-darkgray bg-midnight/60 text-xs uppercase text-mutedgray">
              <tr>
                <th className="px-4 py-3">Pengunjung</th>
                <th className="px-4 py-3">Tanggal & Jam</th>
                <th className="px-4 py-3">Tarif</th>
                <th className="px-4 py-3">Metode</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-darkgray">
              {db.dailyVisitors.map((dv) => {
                const tx = db.transactions.find((t) => t.dailyVisitorId === dv.id);
                return (
                  <tr key={dv.id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold">{dv.fullName}</p>
                      <p className="text-xs text-mutedgray">{dv.whatsapp || 'Tanpa WA'}</p>
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums">
                      {formatTanggalIndo(dv.visitDate)} • {dv.visitTime} WIB
                    </td>
                    <td className="px-4 py-3 font-bold tabular-nums">{formatRupiah(dv.ticketPrice)}</td>
                    <td className="px-4 py-3 text-xs">{PAYMENT_METHOD_LABELS[dv.paymentMethod]}</td>
                    <td className="px-4 py-3"><PaymentBadge status={dv.paymentStatus} /></td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-2">
                        {tx && (
                          <button
                            onClick={() => setReceiptTx(tx)}
                            className="inline-flex items-center gap-1 rounded-lg border border-darkgray px-2.5 py-1.5 text-xs hover:bg-darkgray"
                          >
                            <Receipt className="h-3.5 w-3.5" /> Struk
                          </button>
                        )}
                        {!dv.convertedToMemberId ? (
                          <button
                            onClick={() => convertVisitorToMember(dv.id, dv.paymentMethod)}
                            className="inline-flex items-center gap-1 rounded-lg bg-limeaccent/15 px-2.5 py-1.5 text-xs font-semibold text-limeaccent hover:bg-limeaccent/25"
                          >
                            <ArrowRightCircle className="h-3.5 w-3.5" /> Jadikan Member
                          </button>
                        ) : (
                          <span className="text-[11px] text-successgreen self-center">Sudah Member</span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>

      <Modal open={openAdd} onClose={() => setOpenAdd(false)} title="Catat Pengunjung Harian">
        <form onSubmit={handleSubmit} className="space-y-3.5">
          {error && <p className="rounded-lg bg-dangerred/15 p-2 text-xs text-dangerred">{error}</p>}
          {expiredMembers.length > 0 && (
            <div>
              <label className="mb-1 block text-xs text-mutedgray">Atau pilih Member Kedaluwarsa (opsional)</label>
              <select
                value={form.memberId}
                onChange={(e) => {
                  const mid = e.target.value;
                  const found = expiredMembers.find((m) => m.id === mid);
                  setForm({
                    ...form,
                    memberId: mid,
                    fullName: found ? found.fullName : form.fullName,
                    whatsapp: found ? found.whatsapp : form.whatsapp,
                  });
                }}
                className="w-full rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm text-offwhite"
              >
                <option value="">-- Pengunjung Umum (Tanpa ID) --</option>
                {expiredMembers.map((em) => (
                  <option key={em.id} value={em.id}>{em.fullName} (#{em.memberCode})</option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs text-mutedgray">Nama Pengunjung *</label>
            <input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="w-full rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm text-offwhite" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-mutedgray">Nomor WA (Opsional)</label>
              <input value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} className="w-full rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm text-offwhite" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-mutedgray">Harga Tiket (Rp)</label>
              <input type="number" min={0} required value={form.ticketPrice} onChange={(e) => setForm({ ...form, ticketPrice: Number(e.target.value) })} className="w-full rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm text-offwhite tabular-nums" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-mutedgray">Metode Pembayaran</label>
              <select value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value as PaymentMethod })} className="w-full rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm text-offwhite">
                <option value="cash">Tunai</option>
                <option value="transfer">Transfer Bank</option>
                <option value="qris">QRIS</option>
                <option value="other">Lainnya</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-mutedgray">Status</label>
              <select value={form.paymentStatus} onChange={(e) => setForm({ ...form, paymentStatus: e.target.value as PaymentStatus })} className="w-full rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm text-offwhite">
                <option value="succeeded">Berhasil</option>
                <option value="pending">Menunggu Pembayaran</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs text-mutedgray">Catatan</label>
            <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm text-offwhite" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpenAdd(false)} className="rounded-lg border border-darkgray px-4 py-2 text-xs">Batal</button>
            <button type="submit" className="rounded-lg bg-limeaccent px-4 py-2 text-xs font-bold text-midnight">Konfirmasi & Buat Struk</button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(receiptTx)} onClose={() => setReceiptTx(null)} title="Bukti Pembayaran">
        {receiptTx && (
          <div className="space-y-4 rounded-lg border border-darkgray bg-midnight p-4 font-mono text-xs">
            <div className="text-center border-b border-dashed border-darkgray pb-3">
              <p className="font-display text-2xl font-bold text-limeaccent uppercase">{db.settings.gymName}</p>
              <p className="text-mutedgray">{db.settings.address}</p>
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between"><span>No. Invoice</span><span>{receiptTx.invoiceNo}</span></div>
              <div className="flex justify-between"><span>Nama</span><span>{receiptTx.customerName}</span></div>
              <div className="flex justify-between"><span>Layanan</span><span>{receiptTx.description}</span></div>
              <div className="flex justify-between"><span>Metode</span><span>{PAYMENT_METHOD_LABELS[receiptTx.paymentMethod]}</span></div>
              <div className="flex justify-between border-t border-dashed border-darkgray pt-2 text-sm font-bold text-limeaccent">
                <span>TOTAL</span><span>{formatRupiah(receiptTx.amount)}</span>
              </div>
            </div>
            <button onClick={() => window.print()} className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-limeaccent py-2 font-sans text-xs font-bold text-midnight">
              <Printer className="h-4 w-4" /> Cetak Bukti Pembayaran
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
};
