import React, { useState } from 'react';
import { CreditCard, MessageCircle } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { Modal, Panel, StatusBadge } from '@/components/ui/Components';
import { applyWaTemplate, buildWhatsappLink, formatRupiah, formatTanggalIndo } from '@/utils/format';
import { calculateRenewalWindow } from '@/utils/membership';
import type { MemberWithComputed, PaymentMethod } from '@/types';

export const MembershipsPage: React.FC = () => {
  const { db, membersComputed, renewMembership } = useApp();
  const [target, setTarget] = useState<MemberWithComputed | null>(null);
  const [method, setMethod] = useState<PaymentMethod>('cash');

  const activeList = membersComputed.filter((m) => !m.isArchived);
  const previewWin = target
    ? calculateRenewalWindow(target.membershipEndDate, db.settings.durationMode, db.settings.monthlyDurationDays)
    : null;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-wide">
          Sistem Membership Otomatis
        </h1>
        <p className="text-sm text-mutedgray">
          Tarif saat ini: Bulanan <strong className="text-limeaccent">{formatRupiah(db.settings.monthlyPrice)}</strong> (
          {db.settings.durationMode === 'calendar_month' ? '1 bulan kalender' : `${db.settings.monthlyDurationDays} hari`}) • Harian{' '}
          <strong className="text-offwhite">{formatRupiah(db.settings.dailyTicketPrice)}</strong>.
        </p>
      </div>

      <Panel className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-darkgray bg-midnight/60 text-xs uppercase text-mutedgray">
              <tr>
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">Mulai</th>
                <th className="px-4 py-3">Hari Terakhir Aktif</th>
                <th className="px-4 py-3">Sisa</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-darkgray">
              {activeList.map((m) => {
                const msg = applyWaTemplate(
                  m.membershipStatus === 'expired' ? db.settings.waTemplateExpired : db.settings.waTemplateReminder,
                  {
                    nama: m.fullName,
                    gym: db.settings.gymName,
                    tanggal_berakhir: formatTanggalIndo(m.membershipEndDate),
                    harga_bulanan: db.settings.monthlyPrice,
                    harga_harian: db.settings.dailyTicketPrice,
                  }
                );
                return (
                  <tr key={m.id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold">{m.fullName}</p>
                      <p className="font-mono text-xs text-limeaccent">{m.memberCode}</p>
                    </td>
                    <td className="px-4 py-3 text-xs">{formatTanggalIndo(m.membershipStartDate)}</td>
                    <td className="px-4 py-3 text-xs font-medium">{formatTanggalIndo(m.membershipEndDate)}</td>
                    <td className="px-4 py-3 font-semibold tabular-nums">
                      {m.daysRemaining === null ? '-' : m.daysRemaining < 0 ? `Lewat ${Math.abs(m.daysRemaining)} hr` : `${m.daysRemaining} hr`}
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={m.membershipStatus} /></td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-2">
                        <a href={buildWhatsappLink(m.whatsapp, msg)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg bg-successgreen/15 px-2.5 py-1.5 text-xs font-semibold text-successgreen">
                          <MessageCircle className="h-3.5 w-3.5" /> WA
                        </a>
                        <button onClick={() => setTarget(m)} className="inline-flex items-center gap-1 rounded-lg bg-limeaccent px-3 py-1.5 text-xs font-bold text-midnight">
                          <CreditCard className="h-3.5 w-3.5" /> Perpanjang
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>

      <Modal open={Boolean(target)} onClose={() => setTarget(null)} title="Perpanjang Membership Otomatis">
        {target && previewWin && (
          <div className="space-y-4">
            <div className="rounded-lg border border-darkgray bg-midnight p-3 text-sm space-y-1">
              <p className="font-bold">{target.fullName} (#{target.memberCode})</p>
              <p className="text-xs text-mutedgray">Periode baru otomatis: <strong className="text-limeaccent">{formatTanggalIndo(previewWin.startDate)} – {formatTanggalIndo(previewWin.endDate)}</strong></p>
              <p className="text-xs text-mutedgray">Tagihan: <strong className="text-offwhite">{formatRupiah(db.settings.monthlyPrice)}</strong></p>
            </div>
            <select value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)} className="w-full rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm text-offwhite">
              <option value="cash">Tunai</option>
              <option value="transfer">Transfer Bank</option>
              <option value="qris">QRIS</option>
              <option value="other">Lainnya</option>
            </select>
            <div className="flex justify-end gap-2">
              <button onClick={() => setTarget(null)} className="rounded-lg border border-darkgray px-4 py-2 text-xs">Batal</button>
              <button
                onClick={() => {
                  renewMembership({ memberId: target.id, paymentMethod: method, paymentStatus: 'succeeded', idempotencyKey: `ms-rn-${target.id}-${Date.now()}` });
                  setTarget(null);
                }}
                className="rounded-lg bg-limeaccent px-4 py-2 text-xs font-bold text-midnight"
              >
                Konfirmasi Pembayaran
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
