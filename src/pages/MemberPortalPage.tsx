import React from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { LogOut, MessageCircle } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { MemberCard } from '@/components/MemberCard';
import { Panel, PaymentBadge, StatusBadge } from '@/components/ui/Components';
import { buildWhatsappLink, formatRupiah, formatTanggalIndo, formatTanggalJamWib } from '@/utils/format';

export const MemberPortalPage: React.FC = () => {
  const { db, activeMemberPortal, logoutMemberPortal } = useApp();
  const navigate = useNavigate();

  if (!activeMemberPortal) return <Navigate to="/login" replace />;

  const myAttendance = db.attendance.filter((a) => a.memberId === activeMemberPortal.id);
  const myPayments = db.transactions.filter((t) => t.memberId === activeMemberPortal.id);
  const myNotifs = db.notifications.filter((n) => n.recipientRole === 'member' && n.memberId === activeMemberPortal.id);
  const progressPct =
    activeMemberPortal.daysRemaining === null
      ? 0
      : Math.max(0, Math.min(100, Math.round((Math.max(0, activeMemberPortal.daysRemaining) / (db.settings.monthlyDurationDays || 30)) * 100)));

  return (
    <div className="min-h-screen bg-midnight text-offwhite p-4 lg:p-8">
      <div className="mx-auto max-w-4xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-darkgray pb-4">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-limeaccent">Portal Pribadi Member</p>
            <h1 className="font-display text-4xl font-extrabold uppercase">{activeMemberPortal.fullName}</h1>
          </div>
          <div className="flex gap-2">
            <a
              href={buildWhatsappLink(db.settings.whatsappNumber, `Halo Admin ${db.settings.gymName}, saya ${activeMemberPortal.fullName} (#${activeMemberPortal.memberCode}) ingin bertanya tentang membership.`)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-successgreen/15 px-3 py-2 text-xs font-semibold text-successgreen"
            >
              <MessageCircle className="h-4 w-4" /> Hubungi Admin WA
            </a>
            <button
              onClick={() => { logoutMemberPortal(); navigate('/login'); }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-darkgray px-3 py-2 text-xs font-semibold text-dangerred"
            >
              <LogOut className="h-4 w-4" /> Keluar
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Panel className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs text-mutedgray uppercase">Status Membership</span>
              <StatusBadge status={activeMemberPortal.membershipStatus} />
            </div>
            <p className="font-display text-4xl font-extrabold text-limeaccent tabular-nums">
              {activeMemberPortal.daysRemaining !== null && activeMemberPortal.daysRemaining >= 0
                ? `${activeMemberPortal.daysRemaining} Hari Tersisa`
                : 'Kedaluwarsa'}
            </p>
            <p className="text-xs text-mutedgray">Berakhir pada {formatTanggalIndo(activeMemberPortal.membershipEndDate)}</p>
            <div className="h-2.5 w-full rounded-full bg-midnight overflow-hidden">
              <div className="h-full bg-limeaccent" style={{ width: `${progressPct}%` }} />
            </div>
            <p className="text-xs text-mutedgray pt-2">Total Kunjungan Tercatat: <strong className="text-offwhite">{activeMemberPortal.totalVisits} kali</strong></p>
          </Panel>

          <Panel className="p-5">
            <MemberCard member={activeMemberPortal} gymName={db.settings.gymName} showActions={false} />
          </Panel>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Panel className="p-5">
            <h2 className="font-display text-xl font-bold uppercase mb-3">Riwayat Absensi</h2>
            <div className="divide-y divide-darkgray text-xs">
              {myAttendance.map((a) => (
                <div key={a.id} className="flex justify-between py-2">
                  <span>{formatTanggalJamWib(a.checkInAt)}</span>
                  <span className="uppercase text-mutedgray">{a.status}</span>
                </div>
              ))}
              {myAttendance.length === 0 && <p className="text-mutedgray py-3">Belum ada riwayat absensi.</p>}
            </div>
          </Panel>
          <Panel className="p-5">
            <h2 className="font-display text-xl font-bold uppercase mb-3">Riwayat Pembayaran</h2>
            <div className="divide-y divide-darkgray text-xs">
              {myPayments.map((p) => (
                <div key={p.id} className="flex items-center justify-between py-2">
                  <div>
                    <p className="font-mono text-limeaccent">{p.invoiceNo}</p>
                    <p className="text-mutedgray">{formatRupiah(p.amount)}</p>
                  </div>
                  <PaymentBadge status={p.paymentStatus} />
                </div>
              ))}
              {myPayments.length === 0 && <p className="text-mutedgray py-3">Belum ada pembayaran.</p>}
            </div>
          </Panel>
        </div>

        <Panel className="p-5">
          <h2 className="font-display text-xl font-bold uppercase mb-3">Notifikasi Membership</h2>
          <div className="space-y-2 text-xs">
            {myNotifs.map((n) => (
              <div key={n.id} className="rounded-lg border border-darkgray bg-midnight p-3">
                <p className="font-bold text-offwhite">{n.title}</p>
                <p className="text-mutedgray mt-0.5">{n.message}</p>
              </div>
            ))}
            {myNotifs.length === 0 && <p className="text-mutedgray">Belum ada notifikasi.</p>}
          </div>
        </Panel>
      </div>
    </div>
  );
};
