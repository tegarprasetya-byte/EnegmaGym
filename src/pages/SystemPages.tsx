import React, { useState } from 'react';
import { Bell, CheckCheck, KeyRound, MessageCircle, Plus, RotateCcw, Shield, Trash2 } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { Panel } from '@/components/ui/Components';
import { applyWaTemplate, buildWhatsappLink, formatTanggalIndo, formatTanggalJamWib } from '@/utils/format';

export const NotificationsPage: React.FC = () => {
  const { db, membersComputed, markNotificationRead, markAllNotificationsRead } = useApp();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const list = db.notifications.filter(
    (n) => n.recipientRole === 'admin' && (filter === 'all' || !n.isRead)
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-wide">Pusat Notifikasi</h1>
          <p className="text-sm text-mutedgray">Pengingat otomatis admin & pintasan pesan WhatsApp (wa.me).</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setFilter(filter === 'all' ? 'unread' : 'all')} className="rounded-lg border border-darkgray px-3 py-2 text-xs font-semibold">
            {filter === 'all' ? 'Tampilkan Belum Dibaca' : 'Tampilkan Semua'}
          </button>
          <button onClick={markAllNotificationsRead} className="inline-flex items-center gap-1.5 rounded-lg bg-limeaccent px-3 py-2 text-xs font-bold text-midnight">
            <CheckCheck className="h-4 w-4" /> Tandai Semua Dibaca
          </button>
        </div>
      </div>

      <Panel className="divide-y divide-darkgray">
        {list.map((n) => {
          const member = membersComputed.find((m) => m.id === n.memberId);
          const waMsg = member
            ? applyWaTemplate(db.settings.waTemplateReminder, {
                nama: member.fullName,
                gym: db.settings.gymName,
                tanggal_berakhir: formatTanggalIndo(member.membershipEndDate),
                harga_bulanan: db.settings.monthlyPrice,
                harga_harian: db.settings.dailyTicketPrice,
              })
            : '';
          return (
            <div key={n.id} className={`flex flex-wrap items-start justify-between gap-3 p-4 ${n.isRead ? 'opacity-65' : 'bg-limeaccent/5'}`}>
              <div className="flex gap-3">
                <Bell className={`h-5 w-5 shrink-0 mt-0.5 ${n.isRead ? 'text-mutedgray' : 'text-limeaccent'}`} />
                <div>
                  <p className="text-sm font-bold">{n.title}</p>
                  <p className="text-xs text-mutedgray mt-0.5">{n.message}</p>
                  <p className="text-[11px] text-mutedgray mt-1">{formatTanggalJamWib(n.createdAt)}</p>
                </div>
              </div>
              <div className="flex gap-2">
                {member && (
                  <a href={buildWhatsappLink(member.whatsapp, waMsg)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg bg-successgreen/15 px-2.5 py-1.5 text-xs font-semibold text-successgreen">
                    <MessageCircle className="h-3.5 w-3.5" /> Kirim WA
                  </a>
                )}
                {!n.isRead && (
                  <button onClick={() => markNotificationRead(n.id)} className="rounded-lg border border-darkgray px-2.5 py-1.5 text-xs">
                    Tandai Dibaca
                  </button>
                )}
              </div>
            </div>
          );
        })}
        {list.length === 0 && <p className="p-8 text-center text-sm text-mutedgray">Tidak ada notifikasi.</p>}
      </Panel>
    </div>
  );
};

export const AuditLogsPage: React.FC = () => {
  const { db } = useApp();
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-wide">Log Aktivitas & Audit</h1>
        <p className="text-sm text-mutedgray">Seluruh koreksi absensi, transaksi, perubahan tarif, dan tindakan penting admin.</p>
      </div>
      <Panel className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-darkgray bg-midnight/60 uppercase text-mutedgray">
              <tr>
                <th className="px-4 py-3">Waktu</th>
                <th className="px-4 py-3">Admin</th>
                <th className="px-4 py-3">Aksi</th>
                <th className="px-4 py-3">Entitas</th>
                <th className="px-4 py-3">Alasan / Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-darkgray">
              {db.auditLogs.map((al) => (
                <tr key={al.id}>
                  <td className="px-4 py-3 whitespace-nowrap">{formatTanggalJamWib(al.createdAt)}</td>
                  <td className="px-4 py-3 font-semibold">{al.adminName}</td>
                  <td className="px-4 py-3 font-mono text-limeaccent">{al.action}</td>
                  <td className="px-4 py-3">{al.entityType} {al.entityId ? `#${al.entityId}` : ''}</td>
                  <td className="px-4 py-3 text-mutedgray">
                    {al.reason || '-'}
                    {al.afterData && <pre className="mt-1 rounded bg-midnight p-1.5 text-[10px] overflow-x-auto">{JSON.stringify(al.afterData)}</pre>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
};

export const SettingsPage: React.FC = () => {
  const { db, updateSettings, addKioskDevice, toggleKioskDevice, authorizeCurrentDeviceAsKiosk, revokeCurrentDeviceKiosk, isCurrentDeviceKioskAuthorized, resetDemoDatabase, pushToast } = useApp();
  const [form, setForm] = useState(db.settings);
  const [devName, setDevName] = useState('');
  const [devLoc, setDevLoc] = useState('Meja Resepsionis');
  const [lastToken, setLastToken] = useState('');

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-wide">Pengaturan Sistem</h1>
        <p className="text-sm text-mutedgray">Perubahan harga tidak akan mengubah nominal transaksi lama.</p>
      </div>

      <Panel className="p-5 space-y-4">
        <h2 className="font-display text-xl font-bold uppercase">Identitas Gym & Tarif</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
          <div><label className="text-xs text-mutedgray">Nama Gym</label><input value={form.gymName} onChange={(e) => setForm({ ...form, gymName: e.target.value })} className="mt-1 w-full rounded-lg border border-darkgray bg-midnight px-3 py-2" /></div>
          <div><label className="text-xs text-mutedgray">Nomor WhatsApp Gym</label><input value={form.whatsappNumber} onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })} className="mt-1 w-full rounded-lg border border-darkgray bg-midnight px-3 py-2" /></div>
          <div className="md:col-span-2"><label className="text-xs text-mutedgray">Alamat Gym</label><input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="mt-1 w-full rounded-lg border border-darkgray bg-midnight px-3 py-2" /></div>
          <div><label className="text-xs text-mutedgray">Harga Membership Bulanan (Rp)</label><input type="number" value={form.monthlyPrice} onChange={(e) => setForm({ ...form, monthlyPrice: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-darkgray bg-midnight px-3 py-2 tabular-nums" /></div>
          <div><label className="text-xs text-mutedgray">Harga Tiket Harian (Rp)</label><input type="number" value={form.dailyTicketPrice} onChange={(e) => setForm({ ...form, dailyTicketPrice: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-darkgray bg-midnight px-3 py-2 tabular-nums" /></div>
          <div>
            <label className="text-xs text-mutedgray">Mode Durasi Membership</label>
            <select value={form.durationMode} onChange={(e) => setForm({ ...form, durationMode: e.target.value as 'fixed_days' | 'calendar_month' })} className="mt-1 w-full rounded-lg border border-darkgray bg-midnight px-3 py-2">
              <option value="fixed_days">Jumlah Hari Tetap (Default 30 Hari)</option>
              <option value="calendar_month">Satu Bulan Kalender</option>
            </select>
          </div>
          <div><label className="text-xs text-mutedgray">Durasi Hasil Absensi Kiosk (Detik)</label><input type="number" min={2} max={15} value={form.kioskResultDurationSec} onChange={(e) => setForm({ ...form, kioskResultDurationSec: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-darkgray bg-midnight px-3 py-2" /></div>
          <div className="md:col-span-2">
            <label className="text-xs text-mutedgray">Template Pesan WhatsApp Pengingat</label>
            <textarea rows={3} value={form.waTemplateReminder} onChange={(e) => setForm({ ...form, waTemplateReminder: e.target.value })} className="mt-1 w-full rounded-lg border border-darkgray bg-midnight px-3 py-2 text-xs" />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.kioskSoundEnabled} onChange={(e) => setForm({ ...form, kioskSoundEnabled: e.target.checked })} />
            Aktifkan suara konfirmasi absensi kiosk
          </label>
        </div>
        <button onClick={() => updateSettings(form)} className="rounded-lg bg-limeaccent px-5 py-2 text-xs font-bold text-midnight">
          Simpan Pengaturan
        </button>
      </Panel>

      <Panel className="p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold uppercase flex items-center gap-2">
            <Shield className="h-5 w-5 text-limeaccent" /> Otorisasi Perangkat Kiosk
          </h2>
          {isCurrentDeviceKioskAuthorized ? (
            <button onClick={revokeCurrentDeviceKiosk} className="rounded-lg border border-dangerred/40 px-3 py-1.5 text-xs font-semibold text-dangerred">
              Cabut Otorisasi Perangkat Ini
            </button>
          ) : (
            <button onClick={() => authorizeCurrentDeviceAsKiosk(db.kioskDevices[0]?.tokenHash || '')} className="rounded-lg bg-successgreen/20 px-3 py-1.5 text-xs font-semibold text-successgreen">
              Otorisasi Perangkat Ini (Demo)
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <input value={devName} onChange={(e) => setDevName(e.target.value)} placeholder="Nama Perangkat (mis: Tablet Kasir 2)" className="flex-1 min-w-[180px] rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm" />
          <input value={devLoc} onChange={(e) => setDevLoc(e.target.value)} placeholder="Lokasi" className="rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm" />
          <button
            onClick={() => {
              if (!devName.trim()) return pushToast({ type: 'warning', title: 'Isi nama perangkat terlebih dahulu' });
              const { rawToken } = addKioskDevice(devName, devLoc);
              setLastToken(rawToken);
              setDevName('');
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-limeaccent px-3.5 py-2 text-xs font-bold text-midnight"
          >
            <Plus className="h-4 w-4" /> Tambah Token Kiosk
          </button>
        </div>
        {lastToken && (
          <div className="rounded-lg border border-limeaccent/40 bg-limeaccent/10 p-3 text-xs">
            Token perangkat baru (simpan baik-baik): <code className="font-bold text-limeaccent ml-1">{lastToken}</code>
          </div>
        )}
        <div className="divide-y divide-darkgray text-sm">
          {db.kioskDevices.map((kd) => (
            <div key={kd.id} className="flex items-center justify-between py-2.5">
              <div>
                <p className="font-semibold flex items-center gap-1.5"><KeyRound className="h-3.5 w-3.5 text-limeaccent" /> {kd.deviceName}</p>
                <p className="text-xs text-mutedgray">{kd.locationLabel} • {kd.deviceTokenPreview}</p>
              </div>
              <button onClick={() => toggleKioskDevice(kd.id, !kd.isActive)} className={`rounded-lg px-3 py-1 text-xs font-semibold ${kd.isActive ? 'bg-successgreen/15 text-successgreen' : 'bg-dangerred/15 text-dangerred'}`}>
                {kd.isActive ? 'Aktif' : 'Nonaktif'}
              </button>
            </div>
          ))}
        </div>
      </Panel>

      <Panel className="p-5 flex items-center justify-between">
        <div>
          <p className="font-semibold text-sm">Reset Data Demo Lokal</p>
          <p className="text-xs text-mutedgray">Mengembalikan seluruh data dummy pengembangan ke kondisi awal.</p>
        </div>
        <button onClick={resetDemoDatabase} className="inline-flex items-center gap-1.5 rounded-lg border border-dangerred/40 px-3.5 py-2 text-xs font-semibold text-dangerred">
          <RotateCcw className="h-4 w-4" /> Reset Demo
        </button>
      </Panel>
    </div>
  );
};

export const AdminProfilePage: React.FC = () => {
  const { adminUser, updateAdminProfile, pushToast } = useApp();
  const [name, setName] = useState(adminUser?.fullName || '');
  const [phone, setPhone] = useState(adminUser?.phone || '');
  const [newPass, setNewPass] = useState('');

  return (
    <div className="space-y-5 max-w-xl">
      <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-wide">Profil Admin</h1>
      <Panel className="p-5 space-y-4">
        <div><label className="text-xs text-mutedgray">Nama Lengkap</label><input value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm" /></div>
        <div><label className="text-xs text-mutedgray">Email Login</label><input value={adminUser?.email || ''} disabled className="mt-1 w-full rounded-lg border border-darkgray bg-midnight/60 px-3 py-2 text-sm text-mutedgray" /></div>
        <div><label className="text-xs text-mutedgray">Nomor Telepon</label><input value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-1 w-full rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm" /></div>
        <button onClick={() => updateAdminProfile(name, phone)} className="rounded-lg bg-limeaccent px-4 py-2 text-xs font-bold text-midnight">Simpan Profil</button>
      </Panel>
      <Panel className="p-5 space-y-3">
        <h2 className="font-display text-xl font-bold uppercase">Ubah Password</h2>
        <input type="password" value={newPass} onChange={(e) => setNewPass(e.target.value)} placeholder="Password baru (min. 8 karakter)" className="w-full rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm" />
        <button
          onClick={() => {
            if (newPass.length < 8) return pushToast({ type: 'error', title: 'Password minimal 8 karakter' });
            setNewPass('');
            pushToast({ type: 'success', title: 'Permintaan perubahan password diproses' });
          }}
          className="rounded-lg border border-darkgray bg-charcoal px-4 py-2 text-xs font-semibold hover:bg-darkgray"
        >
          Perbarui Password
        </button>
      </Panel>
    </div>
  );
};
