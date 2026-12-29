import React, { useMemo, useState } from 'react';
import { Ban, Download, Edit3, Plus, Search } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { Modal, Panel } from '@/components/ui/Components';
import { formatTanggalIndo, getWibTimeStr, getWibTodayStr } from '@/utils/format';
import { exportReportPdf, exportToCsv, exportToExcel } from '@/utils/export';

export const AttendancePage: React.FC = () => {
  const { db, membersComputed, addManualAttendance, correctAttendance, cancelAttendance, pushToast } = useApp();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [openManual, setOpenManual] = useState(false);
  const [manualMemberId, setManualMemberId] = useState(membersComputed[0]?.id || '');
  const [manualDate, setManualDate] = useState(getWibTodayStr());
  const [manualTime, setManualTime] = useState('08:00');
  const [manualNotes, setManualNotes] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.attendance.filter((a) => {
      if (typeFilter !== 'all' && a.visitType !== typeFilter) return false;
      if (startDate && a.visitDate < startDate) return false;
      if (endDate && a.visitDate > endDate) return false;
      if (q) {
        return (
          a.visitorNameSnapshot.toLowerCase().includes(q) ||
          (a.memberCodeSnapshot || '').includes(q)
        );
      }
      return true;
    });
  }, [db.attendance, search, typeFilter, startDate, endDate]);

  const exportRows = filtered.map((a) => [
    a.memberCodeSnapshot || '-',
    a.visitorNameSnapshot,
    a.visitDate,
    `${getWibTimeStr(new Date(a.checkInAt))} WIB`,
    a.visitType === 'monthly_member' ? 'Member Bulanan' : 'Pengunjung Harian',
    a.status,
    a.recordMethod,
  ]);
  const headers = ['ID Member', 'Nama', 'Tanggal', 'Jam Masuk', 'Jenis Kunjungan', 'Status', 'Metode'];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-wide">
            Riwayat & Kelola Absensi
          </h1>
          <p className="text-sm text-mutedgray">Setiap koreksi dan pembatalan otomatis dicatat pada Log Aktivitas admin.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => exportToCsv('riwayat-absensi.csv', headers, exportRows)} className="inline-flex items-center gap-1 rounded-lg border border-darkgray bg-charcoal px-3 py-2 text-xs font-semibold hover:bg-darkgray">
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
          <button onClick={() => exportToExcel('riwayat-absensi.xlsx', 'Absensi', headers, exportRows)} className="inline-flex items-center gap-1 rounded-lg border border-darkgray bg-charcoal px-3 py-2 text-xs font-semibold hover:bg-darkgray">
            <Download className="h-3.5 w-3.5" /> Excel
          </button>
          <button
            onClick={() =>
              exportReportPdf({
                gymName: db.settings.gymName,
                gymAddress: db.settings.address,
                title: 'Laporan Riwayat Absensi',
                periodLabel: startDate && endDate ? `${startDate} s.d. ${endDate}` : 'Semua Periode',
                headers,
                rows: exportRows,
                summaryItems: [{ label: 'Total Baris Data', value: String(exportRows.length) }],
              })
            }
            className="inline-flex items-center gap-1 rounded-lg border border-darkgray bg-charcoal px-3 py-2 text-xs font-semibold hover:bg-darkgray"
          >
            <Download className="h-3.5 w-3.5" /> PDF
          </button>
          <button onClick={() => setOpenManual(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-limeaccent px-3.5 py-2 text-xs font-bold text-midnight">
            <Plus className="h-4 w-4" /> Absensi Manual
          </button>
        </div>
      </div>

      <Panel className="p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[190px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-mutedgray" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari nama atau ID member..." className="w-full rounded-lg border border-darkgray bg-midnight pl-9 pr-3 py-2 text-sm text-offwhite" />
        </div>
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm text-offwhite">
          <option value="all">Semua Jenis</option>
          <option value="monthly_member">Member Bulanan</option>
          <option value="daily_visitor">Pengunjung Harian</option>
        </select>
        <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="rounded-lg border border-darkgray bg-midnight px-2.5 py-2 text-xs text-offwhite" />
        <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="rounded-lg border border-darkgray bg-midnight px-2.5 py-2 text-xs text-offwhite" />
      </Panel>

      <Panel className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-darkgray bg-midnight/60 text-xs uppercase text-mutedgray">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Nama</th>
                <th className="px-4 py-3">Tanggal</th>
                <th className="px-4 py-3">Jam Masuk</th>
                <th className="px-4 py-3">Jenis</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Metode</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-darkgray">
              {filtered.map((a) => (
                <tr key={a.id} className={a.status === 'cancelled' ? 'opacity-50' : ''}>
                  <td className="px-4 py-3 font-mono text-xs text-limeaccent">{a.memberCodeSnapshot || '-'}</td>
                  <td className="px-4 py-3 font-semibold">{a.visitorNameSnapshot}</td>
                  <td className="px-4 py-3 text-xs">{formatTanggalIndo(a.visitDate)}</td>
                  <td className="px-4 py-3 font-mono text-xs tabular-nums">{getWibTimeStr(new Date(a.checkInAt))} WIB</td>
                  <td className="px-4 py-3 text-xs">{a.visitType === 'monthly_member' ? 'Member Bulanan' : 'Pengunjung Harian'}</td>
                  <td className="px-4 py-3 text-xs uppercase font-semibold">{a.status}</td>
                  <td className="px-4 py-3 text-xs text-mutedgray">{a.recordMethod}</td>
                  <td className="px-4 py-3 text-right">
                    {a.status !== 'cancelled' && (
                      <div className="inline-flex gap-1.5">
                        <button
                          onClick={() => {
                            const newTime = window.prompt('Masukkan jam baru (format JJ:MM, contoh 16:30):', '16:30');
                            if (!newTime) return;
                            const reason = window.prompt('Alasan koreksi (wajib):');
                            if (!reason) return;
                            correctAttendance(a.id, newTime, reason);
                          }}
                          className="rounded-lg p-1.5 text-warningorange hover:bg-warningorange/15"
                          title="Koreksi"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => {
                            const reason = window.prompt('Alasan pembatalan absensi (wajib):');
                            if (!reason) return;
                            cancelAttendance(a.id, reason);
                          }}
                          className="rounded-lg p-1.5 text-dangerred hover:bg-dangerred/15"
                          title="Batalkan"
                        >
                          <Ban className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Modal open={openManual} onClose={() => setOpenManual(false)} title="Tambah Absensi Manual">
        <div className="space-y-3">
          <select value={manualMemberId} onChange={(e) => setManualMemberId(e.target.value)} className="w-full rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm text-offwhite">
            {membersComputed.map((m) => (
              <option key={m.id} value={m.id}>{m.fullName} (#{m.memberCode})</option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-3">
            <input type="date" value={manualDate} onChange={(e) => setManualDate(e.target.value)} className="rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm text-offwhite" />
            <input type="time" value={manualTime} onChange={(e) => setManualTime(e.target.value)} className="rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm text-offwhite" />
          </div>
          <input value={manualNotes} onChange={(e) => setManualNotes(e.target.value)} placeholder="Catatan koreksi / alasan manual" className="w-full rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm text-offwhite" />
          <div className="flex justify-end gap-2">
            <button onClick={() => setOpenManual(false)} className="rounded-lg border border-darkgray px-4 py-2 text-xs">Batal</button>
            <button
              onClick={() => {
                const res = addManualAttendance(manualMemberId, manualDate, manualTime, manualNotes);
                if (!res.ok) pushToast({ type: 'error', title: res.error || 'Gagal menyimpan' });
                else setOpenManual(false);
              }}
              className="rounded-lg bg-limeaccent px-4 py-2 text-xs font-bold text-midnight"
            >
              Simpan Absensi
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
