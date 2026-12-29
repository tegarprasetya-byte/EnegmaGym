import React, { useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Archive,
  CreditCard,
  Eye,
  MessageCircle,
  Plus,
  Search,
  Upload,
  UserCheck,
  UserX,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import type { MembershipStatus, MemberWithComputed, PaymentMethod, PaymentStatus } from '@/types';
import { Modal, Panel, StatusBadge } from '@/components/ui/Components';
import { applyWaTemplate, buildWhatsappLink, formatRupiah, formatTanggalIndo } from '@/utils/format';
import { memberFormSchema } from '@/utils/validation';
import { parseSpreadsheetFile } from '@/utils/export';

export const MembersPage: React.FC = () => {
  const {
    db,
    membersComputed,
    addMember,
    renewMembership,
    toggleMemberDeactivation,
    archiveMember,
    approveMemberPortal,
    importMembersBatch,
    pushToast,
  } = useApp();

  const [params] = useSearchParams();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>(params.get('status') || 'all');
  const [showArchived, setShowArchived] = useState(false);

  const [openAdd, setOpenAdd] = useState(params.get('action') === 'add');
  const [renewTarget, setRenewTarget] = useState<MemberWithComputed | null>(null);
  const [renewMethod, setRenewMethod] = useState<PaymentMethod>('cash');
  const [renewStatus, setRenewStatus] = useState<PaymentStatus>('succeeded');
  const [renewNotes, setRenewNotes] = useState('');

  // Form tambah member
  const [form, setForm] = useState({
    fullName: '',
    whatsapp: '',
    legacyCardId: '',
    gender: 'Laki-laki' as 'Laki-laki' | 'Perempuan',
    birthDate: '',
    address: '',
    adminNotes: '',
    activateNow: true,
    paymentMethod: 'cash' as PaymentMethod,
    paymentStatus: 'succeeded' as PaymentStatus,
  });
  const [formError, setFormError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return membersComputed.filter((m) => {
      if (m.isArchived !== showArchived) return false;
      if (statusFilter !== 'all' && m.membershipStatus !== (statusFilter as MembershipStatus)) return false;
      if (q) {
        return (
          m.fullName.toLowerCase().includes(q) ||
          m.memberCode.includes(q) ||
          (m.legacyCardId || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [membersComputed, search, statusFilter, showArchived]);

  const pendingPortal = membersComputed.filter((m) => m.portalStatus === 'pending');

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = memberFormSchema.safeParse({
      fullName: form.fullName,
      whatsapp: form.whatsapp,
      legacyCardId: form.legacyCardId,
      gender: form.gender,
      birthDate: form.birthDate || undefined,
      address: form.address || undefined,
      adminNotes: form.adminNotes || undefined,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Periksa kembali isian form.');
      return;
    }
    setFormError('');
    addMember({
      ...form,
      legacyCardId: form.legacyCardId || undefined,
      birthDate: form.birthDate || undefined,
      address: form.address || undefined,
      adminNotes: form.adminNotes || undefined,
    });
    setOpenAdd(false);
    setForm({
      fullName: '',
      whatsapp: '',
      legacyCardId: '',
      gender: 'Laki-laki',
      birthDate: '',
      address: '',
      adminNotes: '',
      activateNow: true,
      paymentMethod: 'cash',
      paymentStatus: 'succeeded',
    });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const rows = await parseSpreadsheetFile(file);
      const mapped = rows.map((r) => ({
        fullName: r.fullName || r.nama || r.Nama || r['Nama Lengkap'] || '',
        whatsapp: String(r.whatsapp || r.WhatsApp || r.no_wa || r['No WA'] || ''),
        legacyCardId: String(r.legacyCardId || r.id_lama || r['ID Lama'] || ''),
        address: String(r.address || r.alamat || r.Alamat || ''),
      }));
      importMembersBatch(mapped);
    } catch {
      pushToast({ type: 'error', title: 'Gagal membaca file Excel/CSV' });
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-wide">
            Kelola Data Member
          </h1>
          <p className="text-sm text-mutedgray">ID 6 digit unik permanen, status dihitung otomatis sesuai tanggal WIB.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input ref={fileRef} type="file" accept=".csv,.xlsx,.xls" onChange={handleImportFile} className="hidden" />
          <button
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-darkgray bg-charcoal px-3.5 py-2 text-xs font-semibold text-offwhite hover:bg-darkgray"
          >
            <Upload className="h-4 w-4" /> Impor CSV/Excel
          </button>
          <button
            onClick={() => setOpenAdd(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-limeaccent px-3.5 py-2 text-xs font-bold text-midnight hover:opacity-90"
          >
            <Plus className="h-4 w-4" /> Tambah Member
          </button>
        </div>
      </div>

      {pendingPortal.length > 0 && (
        <Panel className="border-warningorange/40 bg-warningorange/5 p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-warningorange">
            Permintaan Aktivasi Akun Pribadi Member ({pendingPortal.length})
          </p>
          <div className="mt-2 space-y-2">
            {pendingPortal.map((pm) => (
              <div key={pm.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span>
                  <strong>{pm.fullName}</strong> (#{pm.memberCode}) — WA {pm.whatsapp}
                </span>
                <div className="flex gap-2">
                  <button
                    onClick={() => approveMemberPortal(pm.id, 'approved')}
                    className="rounded-lg bg-successgreen px-3 py-1 text-xs font-semibold text-midnight"
                  >
                    Setujui
                  </button>
                  <button
                    onClick={() => approveMemberPortal(pm.id, 'rejected')}
                    className="rounded-lg border border-dangerred/40 px-3 py-1 text-xs font-semibold text-dangerred"
                  >
                    Tolak
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {/* Filter Toolbar */}
      <Panel className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-mutedgray" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, ID 6 digit, atau ID kartu lama..."
              className="w-full rounded-lg border border-gray-200 dark:border-darkgray bg-offwhite dark:bg-midnight pl-9 pr-3 py-2 text-sm focus:border-limeaccent focus:outline-none"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-gray-200 dark:border-darkgray bg-offwhite dark:bg-midnight px-3 py-2 text-sm focus:border-limeaccent focus:outline-none"
          >
            <option value="all">Semua Status</option>
            <option value="active">Aktif</option>
            <option value="expiring_soon">Hampir Berakhir</option>
            <option value="expiring_today">Berakhir Hari Ini</option>
            <option value="expired">Kedaluwarsa</option>
            <option value="deactivated">Dinonaktifkan</option>
          </select>
          <button
            onClick={() => setShowArchived((s) => !s)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold ${
              showArchived ? 'border-limeaccent bg-limeaccent/10 text-limeaccent' : 'border-darkgray text-mutedgray'
            }`}
          >
            <Archive className="h-4 w-4" /> {showArchived ? 'Tampilkan Aktif' : 'Lihat Arsip'}
          </button>
        </div>
      </Panel>

      {/* Tabel Responsif */}
      <Panel className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-gray-200 dark:border-darkgray bg-gray-50 dark:bg-midnight/60 text-xs uppercase tracking-wider text-mutedgray">
              <tr>
                <th className="px-4 py-3">ID Member</th>
                <th className="px-4 py-3">Nama Lengkap</th>
                <th className="px-4 py-3">WhatsApp</th>
                <th className="px-4 py-3">Berakhir</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Kunj.</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-darkgray">
              {filtered.map((m) => {
                const waText = applyWaTemplate(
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
                  <tr key={m.id} className="hover:bg-gray-50 dark:hover:bg-darkgray/30">
                    <td className="px-4 py-3 font-mono font-bold text-limeaccent tabular-nums">
                      {m.memberCode}
                      {m.legacyCardId && (
                        <span className="block text-[10px] font-normal text-mutedgray">Lama: {m.legacyCardId}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-semibold">{m.fullName}</td>
                    <td className="px-4 py-3 text-mutedgray tabular-nums">{m.whatsapp}</td>
                    <td className="px-4 py-3 text-xs tabular-nums">
                      {formatTanggalIndo(m.membershipEndDate)}
                      {m.daysRemaining !== null && m.daysRemaining >= 0 && (
                        <span className="block text-[11px] text-mutedgray">Sisa {m.daysRemaining} hari</span>
                      )}
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={m.membershipStatus} /></td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">{m.totalVisits}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link to={`/admin/members/${m.id}`} className="rounded-lg p-1.5 text-mutedgray hover:bg-darkgray hover:text-offwhite" title="Detail & Kartu">
                          <Eye className="h-4 w-4" />
                        </Link>
                        <button onClick={() => setRenewTarget(m)} className="rounded-lg p-1.5 text-limeaccent hover:bg-limeaccent/15" title="Perpanjang">
                          <CreditCard className="h-4 w-4" />
                        </button>
                        <a href={buildWhatsappLink(m.whatsapp, waText)} target="_blank" rel="noreferrer" className="rounded-lg p-1.5 text-successgreen hover:bg-successgreen/15" title="Kirim Pengingat WA">
                          <MessageCircle className="h-4 w-4" />
                        </a>
                        <button
                          onClick={() => {
                            const reason = window.prompt(
                              m.isDeactivated ? 'Alasan mengaktifkan kembali:' : 'Alasan menonaktifkan member:'
                            );
                            if (reason !== null) toggleMemberDeactivation(m.id, !m.isDeactivated, reason || 'Tindakan admin');
                          }}
                          className="rounded-lg p-1.5 text-warningorange hover:bg-warningorange/15"
                          title={m.isDeactivated ? 'Aktifkan Kembali' : 'Nonaktifkan'}
                        >
                          {m.isDeactivated ? <UserCheck className="h-4 w-4" /> : <UserX className="h-4 w-4" />}
                        </button>
                        <button
                          onClick={() => archiveMember(m.id, !m.isArchived)}
                          className="rounded-lg p-1.5 text-mutedgray hover:bg-darkgray hover:text-offwhite"
                          title={m.isArchived ? 'Pulihkan' : 'Arsipkan'}
                        >
                          <Archive className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-mutedgray">
                    Tidak ada member yang sesuai filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Panel>

      {/* Modal Tambah Member */}
      <Modal open={openAdd} onClose={() => setOpenAdd(false)} title="Tambah Member Baru">
        <form onSubmit={handleAddSubmit} className="space-y-3.5">
          {formError && <p className="rounded-lg bg-dangerred/15 p-2.5 text-xs text-dangerred">{formError}</p>}
          <div>
            <label className="mb-1 block text-xs text-mutedgray">Nama Lengkap *</label>
            <input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="w-full rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm text-offwhite" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-mutedgray">Nomor WhatsApp *</label>
              <input required value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} placeholder="62812..." className="w-full rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm text-offwhite" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-mutedgray">ID Kartu Lama (Opsional)</label>
              <input value={form.legacyCardId} onChange={(e) => setForm({ ...form, legacyCardId: e.target.value })} placeholder="OLD-004" className="w-full rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm text-offwhite" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-mutedgray">Jenis Kelamin</label>
              <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value as 'Laki-laki' | 'Perempuan' })} className="w-full rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm text-offwhite">
                <option value="Laki-laki">Laki-laki</option>
                <option value="Perempuan">Perempuan</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-mutedgray">Tanggal Lahir</label>
              <input type="date" value={form.birthDate} onChange={(e) => setForm({ ...form, birthDate: e.target.value })} className="w-full rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm text-offwhite" />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs text-mutedgray">Alamat (Opsional)</label>
            <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm text-offwhite" />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.activateNow} onChange={(e) => setForm({ ...form, activateNow: e.target.checked })} className="rounded" />
            Aktifkan Membership Bulanan sekarang ({formatRupiah(db.settings.monthlyPrice)})
          </label>
          {form.activateNow && (
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-darkgray bg-midnight/60 p-3">
              <div>
                <label className="mb-1 block text-xs text-mutedgray">Metode Pembayaran</label>
                <select value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value as PaymentMethod })} className="w-full rounded-lg border border-darkgray bg-charcoal px-2.5 py-2 text-xs text-offwhite">
                  <option value="cash">Tunai</option>
                  <option value="transfer">Transfer Bank</option>
                  <option value="qris">QRIS</option>
                  <option value="other">Lainnya</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-mutedgray">Status Pembayaran</label>
                <select value={form.paymentStatus} onChange={(e) => setForm({ ...form, paymentStatus: e.target.value as PaymentStatus })} className="w-full rounded-lg border border-darkgray bg-charcoal px-2.5 py-2 text-xs text-offwhite">
                  <option value="succeeded">Berhasil</option>
                  <option value="pending">Menunggu Pembayaran</option>
                </select>
              </div>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpenAdd(false)} className="rounded-lg border border-darkgray px-4 py-2 text-xs font-semibold text-mutedgray">Batal</button>
            <button type="submit" className="rounded-lg bg-limeaccent px-4 py-2 text-xs font-bold text-midnight">Simpan Member</button>
          </div>
        </form>
      </Modal>

      {/* Modal Perpanjang Membership */}
      <Modal open={Boolean(renewTarget)} onClose={() => setRenewTarget(null)} title="Perpanjang Membership">
        {renewTarget && (
          <div className="space-y-4">
            <div className="rounded-lg border border-darkgray bg-midnight p-3 text-sm">
              <p className="font-bold">{renewTarget.fullName} <span className="font-mono text-limeaccent">#{renewTarget.memberCode}</span></p>
              <p className="mt-0.5 text-xs text-mutedgray">
                Masa aktif saat ini berakhir: {formatTanggalIndo(renewTarget.membershipEndDate)}
              </p>
              <p className="mt-1 text-xs text-limeaccent">
                Nominal default: {formatRupiah(db.settings.monthlyPrice)} ({db.settings.durationMode === 'calendar_month' ? '1 bulan kalender' : `${db.settings.monthlyDurationDays} hari`})
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-mutedgray">Metode Pembayaran</label>
                <select value={renewMethod} onChange={(e) => setRenewMethod(e.target.value as PaymentMethod)} className="w-full rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm text-offwhite">
                  <option value="cash">Tunai</option>
                  <option value="transfer">Transfer Bank</option>
                  <option value="qris">QRIS</option>
                  <option value="other">Lainnya</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-mutedgray">Status</label>
                <select value={renewStatus} onChange={(e) => setRenewStatus(e.target.value as PaymentStatus)} className="w-full rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm text-offwhite">
                  <option value="succeeded">Berhasil</option>
                  <option value="pending">Menunggu Pembayaran</option>
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs text-mutedgray">Catatan (Opsional)</label>
              <input value={renewNotes} onChange={(e) => setRenewNotes(e.target.value)} className="w-full rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm text-offwhite" />
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setRenewTarget(null)} className="rounded-lg border border-darkgray px-4 py-2 text-xs text-mutedgray">Batal</button>
              <button
                onClick={() => {
                  renewMembership({
                    memberId: renewTarget.id,
                    paymentMethod: renewMethod,
                    paymentStatus: renewStatus,
                    notes: renewNotes,
                    idempotencyKey: `rn-${renewTarget.id}-${Date.now()}`,
                  });
                  setRenewTarget(null);
                  setRenewNotes('');
                }}
                className="rounded-lg bg-limeaccent px-4 py-2 text-xs font-bold text-midnight"
              >
                Konfirmasi Perpanjangan
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
