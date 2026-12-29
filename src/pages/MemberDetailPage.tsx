import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CreditCard, MessageCircle } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { MemberCard } from '@/components/MemberCard';
import { Modal, Panel, PaymentBadge, StatusBadge } from '@/components/ui/Components';
import {
  applyWaTemplate,
  buildWhatsappLink,
  formatRupiah,
  formatTanggalIndo,
  formatTanggalJamWib,
  getWibTodayStr,
} from '@/utils/format';
import { addDaysYmd } from '@/utils/membership';
import type { PaymentMethod } from '@/types';

export const MemberDetailPage: React.FC = () => {
  const { id } = useParams();
  const { db, membersComputed, renewMembership } = useApp();
  const [openRenew, setOpenRenew] = useState(false);
  const [method, setMethod] = useState<PaymentMethod>('qris');

  const member = membersComputed.find((m) => m.id === id);

  const calendarDays = useMemo(() => {
    const today = getWibTodayStr();
    const visitSet = new Set(
      db.attendance
        .filter((a) => a.memberId === id && a.status !== 'cancelled')
        .map((a) => a.visitDate)
    );
    const cells = [];
    for (let i = 29; i >= 0; i--) {
      const ymd = addDaysYmd(today, -i);
      cells.push({ ymd, label: ymd.slice(8), attended: visitSet.has(ymd) });
    }
    return cells;
  }, [db.attendance, id]);

  if (!member) {
    return (
      <div className="space-y-4">
        <Link to="/admin/members" className="inline-flex items-center gap-1 text-sm text-limeaccent hover:underline">
          <ArrowLeft className="h-4 w-4" /> Kembali ke Data Member
        </Link>
        <Panel className="p-8 text-center text-mutedgray">Data member tidak ditemukan.</Panel>
      </div>
    );
  }

  const renewals = db.memberships.filter((ms) => ms.memberId === member.id);
  const payments = db.transactions.filter((tx) => tx.memberId === member.id);
  const visits = db.attendance.filter((att) => att.memberId === member.id);
  const waMsg = applyWaTemplate(
    member.membershipStatus === 'expired' ? db.settings.waTemplateExpired : db.settings.waTemplateReminder,
    {
      nama: member.fullName,
      gym: db.settings.gymName,
      tanggal_berakhir: formatTanggalIndo(member.membershipEndDate),
      harga_bulanan: db.settings.monthlyPrice,
      harga_harian: db.settings.dailyTicketPrice,
    }
  );

  const progressPct =
    member.daysRemaining === null
      ? 0
      : Math.max(0, Math.min(100, Math.round((Math.max(0, member.daysRemaining) / (db.settings.monthlyDurationDays || 30)) * 100)));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/admin/members" className="rounded-lg border border-darkgray p-2 hover:bg-darkgray">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="font-display text-3xl font-extrabold uppercase">{member.fullName}</h1>
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-bold text-limeaccent">ID: {member.memberCode}</span>
              <StatusBadge status={member.membershipStatus} />
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href={buildWhatsappLink(member.whatsapp, waMsg)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-successgreen/15 px-3.5 py-2 text-xs font-semibold text-successgreen hover:bg-successgreen/25"
          >
            <MessageCircle className="h-4 w-4" /> Kirim Pengingat WA
          </a>
          <button
            onClick={() => setOpenRenew(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-limeaccent px-3.5 py-2 text-xs font-bold text-midnight hover:opacity-90"
          >
            <CreditCard className="h-4 w-4" /> Perpanjang Membership
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Panel className="p-5 space-y-4">
          <h2 className="font-display text-xl font-bold uppercase tracking-wide">Informasi Pribadi & Membership</h2>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div><dt className="text-xs text-mutedgray">WhatsApp</dt><dd className="font-medium tabular-nums">{member.whatsapp}</dd></div>
            <div><dt className="text-xs text-mutedgray">Jenis Kelamin</dt><dd className="font-medium">{member.gender || '-'}</dd></div>
            <div><dt className="text-xs text-mutedgray">Tanggal Gabung</dt><dd className="font-medium">{formatTanggalIndo(member.joinDate)}</dd></div>
            <div><dt className="text-xs text-mutedgray">Total Kunjungan</dt><dd className="font-bold text-limeaccent tabular-nums">{member.totalVisits} kali</dd></div>
            <div><dt className="text-xs text-mutedgray">Mulai Aktif</dt><dd className="font-medium">{formatTanggalIndo(member.membershipStartDate)}</dd></div>
            <div><dt className="text-xs text-mutedgray">Berakhir</dt><dd className="font-medium">{formatTanggalIndo(member.membershipEndDate)}</dd></div>
            <div className="col-span-2"><dt className="text-xs text-mutedgray">Alamat</dt><dd className="font-medium">{member.address || '-'}</dd></div>
          </dl>
          <div>
            <div className="mb-1 flex justify-between text-xs">
              <span className="text-mutedgray">Sisa Masa Aktif</span>
              <span className="font-semibold tabular-nums">
                {member.daysRemaining !== null && member.daysRemaining >= 0
                  ? `${member.daysRemaining} hari lagi`
                  : 'Kedaluwarsa'}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-midnight">
              <div className="h-full bg-limeaccent transition-all" style={{ width: `${progressPct}%` }} />
            </div>
          </div>
        </Panel>

        <Panel className="p-5">
          <h2 className="font-display text-xl font-bold uppercase tracking-wide mb-4">Kartu Member Digital & Cetak</h2>
          <MemberCard member={member} gymName={db.settings.gymName} />
        </Panel>
      </div>

      {/* Kalender Kehadiran 30 Hari */}
      <Panel className="p-5">
        <h2 className="font-display text-xl font-bold uppercase tracking-wide mb-3">Kalender Kehadiran (30 Hari Terakhir)</h2>
        <div className="grid grid-cols-6 sm:grid-cols-10 gap-1.5">
          {calendarDays.map((c) => (
            <div
              key={c.ymd}
              title={`${formatTanggalIndo(c.ymd)} — ${c.attended ? 'Hadir' : 'Tidak hadir'}`}
              className={`flex h-9 items-center justify-center rounded-md border text-xs font-semibold tabular-nums ${
                c.attended
                  ? 'border-limeaccent bg-limeaccent/20 text-limeaccent'
                  : 'border-darkgray bg-midnight/60 text-mutedgray'
              }`}
            >
              {c.label}
            </div>
          ))}
        </div>
      </Panel>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Panel className="p-5">
          <h2 className="font-display text-xl font-bold uppercase tracking-wide mb-3">Riwayat Perpanjangan</h2>
          <div className="divide-y divide-darkgray text-sm">
            {renewals.map((r) => (
              <div key={r.id} className="flex justify-between py-2.5">
                <div>
                  <p className="font-semibold">{r.planName}</p>
                  <p className="text-xs text-mutedgray">{formatTanggalIndo(r.startDate)} – {formatTanggalIndo(r.endDate)}</p>
                </div>
                <span className="font-bold tabular-nums text-limeaccent">{formatRupiah(r.priceSnapshot)}</span>
              </div>
            ))}
          </div>
        </Panel>
        <Panel className="p-5">
          <h2 className="font-display text-xl font-bold uppercase tracking-wide mb-3">Riwayat Pembayaran</h2>
          <div className="divide-y divide-darkgray text-sm">
            {payments.map((p) => (
              <div key={p.id} className="flex items-center justify-between py-2.5">
                <div>
                  <p className="font-semibold">{p.invoiceNo}</p>
                  <p className="text-xs text-mutedgray">{formatTanggalJamWib(p.paidAt || p.createdAt)}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold tabular-nums">{formatRupiah(p.amount)}</p>
                  <PaymentBadge status={p.paymentStatus} />
                </div>
              </div>
            ))}
            {payments.length === 0 && <p className="py-4 text-xs text-mutedgray">Belum ada pembayaran.</p>}
          </div>
        </Panel>
      </div>

      <Panel className="p-5">
        <h2 className="font-display text-xl font-bold uppercase tracking-wide mb-3">Riwayat Absensi</h2>
        <div className="divide-y divide-darkgray text-sm">
          {visits.map((v) => (
            <div key={v.id} className="flex justify-between py-2">
              <span>{formatTanggalJamWib(v.checkInAt)}</span>
              <span className="text-xs uppercase text-mutedgray">{v.recordMethod} • {v.status}</span>
            </div>
          ))}
          {visits.length === 0 && <p className="py-4 text-xs text-mutedgray">Belum ada riwayat absensi.</p>}
        </div>
      </Panel>

      <Modal open={openRenew} onClose={() => setOpenRenew(false)} title="Konfirmasi Perpanjangan">
        <div className="space-y-4">
          <p className="text-sm text-mutedgray">
            Biaya paket saat ini: <strong className="text-limeaccent">{formatRupiah(db.settings.monthlyPrice)}</strong>
          </p>
          <select value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)} className="w-full rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm text-offwhite">
            <option value="cash">Tunai</option>
            <option value="transfer">Transfer Bank</option>
            <option value="qris">QRIS</option>
            <option value="other">Lainnya</option>
          </select>
          <div className="flex justify-end gap-2">
            <button onClick={() => setOpenRenew(false)} className="rounded-lg border border-darkgray px-4 py-2 text-xs">Batal</button>
            <button
              onClick={() => {
                renewMembership({
                  memberId: member.id,
                  paymentMethod: method,
                  paymentStatus: 'succeeded',
                  idempotencyKey: `detail-rn-${member.id}-${Date.now()}`,
                });
                setOpenRenew(false);
              }}
              className="rounded-lg bg-limeaccent px-4 py-2 text-xs font-bold text-midnight"
            >
              Bayar & Aktifkan
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
