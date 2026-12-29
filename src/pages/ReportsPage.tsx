import React, { useState } from 'react';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { Panel } from '@/components/ui/Components';
import { formatRupiah, getWibTimeStr, PAYMENT_METHOD_LABELS, TX_CATEGORY_LABELS } from '@/utils/format';
import { exportReportPdf, exportToCsv, exportToExcel } from '@/utils/export';

const REPORT_TYPES = [
  { id: 'members', label: 'Laporan Data Member' },
  { id: 'attendance', label: 'Laporan Absensi' },
  { id: 'memberships', label: 'Laporan Membership' },
  { id: 'daily_visitors', label: 'Laporan Pengunjung Harian' },
  { id: 'transactions', label: 'Laporan Transaksi' },
  { id: 'income', label: 'Laporan Pemasukan' },
  { id: 'expenses', label: 'Laporan Pengeluaran' },
  { id: 'cashflow', label: 'Laporan Arus Kas' },
  { id: 'visit_stats', label: 'Laporan Statistik Kunjungan' },
];

export const ReportsPage: React.FC = () => {
  const { db, membersComputed } = useApp();
  const [selected, setSelected] = useState('cashflow');
  const [periodLabel, setPeriodLabel] = useState('Desember 2026');

  const buildDataset = (): { title: string; headers: string[]; rows: (string | number)[][]; summary: { label: string; value: string }[] } => {
    switch (selected) {
      case 'members':
        return {
          title: 'Laporan Data Member',
          headers: ['ID', 'Nama', 'WhatsApp', 'Gabung', 'Berakhir', 'Status', 'Total Kunj.'],
          rows: membersComputed.map((m) => [m.memberCode, m.fullName, m.whatsapp, m.joinDate, m.membershipEndDate || '-', m.membershipStatus, m.totalVisits]),
          summary: [{ label: 'Total Member', value: String(membersComputed.length) }],
        };
      case 'attendance':
        return {
          title: 'Laporan Absensi',
          headers: ['ID', 'Nama', 'Tanggal', 'Jam', 'Jenis', 'Status'],
          rows: db.attendance.map((a) => [a.memberCodeSnapshot || '-', a.visitorNameSnapshot, a.visitDate, getWibTimeStr(new Date(a.checkInAt)), a.visitType, a.status]),
          summary: [{ label: 'Total Kunjungan', value: String(db.attendance.length) }],
        };
      case 'daily_visitors':
        return {
          title: 'Laporan Pengunjung Harian',
          headers: ['Nama', 'WA', 'Tanggal', 'Jam', 'Tarif', 'Metode', 'Status'],
          rows: db.dailyVisitors.map((d) => [d.fullName, d.whatsapp || '-', d.visitDate, d.visitTime, formatRupiah(d.ticketPrice), PAYMENT_METHOD_LABELS[d.paymentMethod], d.paymentStatus]),
          summary: [{ label: 'Total Pengunjung Harian', value: String(db.dailyVisitors.length) }],
        };
      case 'expenses': {
        const total = db.expenses.reduce((s, e) => s + e.amount, 0);
        return {
          title: 'Laporan Pengeluaran',
          headers: ['Tanggal', 'Nama Pengeluaran', 'Kategori', 'Metode', 'Nominal'],
          rows: db.expenses.map((e) => [e.expenseDate, e.title, e.categoryName, PAYMENT_METHOD_LABELS[e.paymentMethod], formatRupiah(e.amount)]),
          summary: [{ label: 'Total Pengeluaran', value: formatRupiah(total) }],
        };
      }
      default: {
        const inc = db.transactions.filter((t) => t.paymentStatus === 'succeeded').reduce((s, t) => s + t.amount, 0);
        const ref = db.transactions.filter((t) => t.paymentStatus === 'refunded').reduce((s, t) => s + t.amount, 0);
        const exp = db.expenses.reduce((s, e) => s + e.amount, 0);
        return {
          title: REPORT_TYPES.find((r) => r.id === selected)?.label || 'Laporan Arus Kas',
          headers: ['Invoice', 'Kategori', 'Nama', 'Metode', 'Status', 'Nominal'],
          rows: db.transactions.map((t) => [t.invoiceNo, TX_CATEGORY_LABELS[t.category], t.customerName, PAYMENT_METHOD_LABELS[t.paymentMethod], t.paymentStatus, formatRupiah(t.amount)]),
          summary: [
            { label: 'Total Pemasukan Bersih', value: formatRupiah(inc - ref) },
            { label: 'Total Pengeluaran', value: formatRupiah(exp) },
            { label: 'Selisih Kas', value: formatRupiah(inc - ref - exp) },
          ],
        };
      }
    }
  };

  const ds = buildDataset();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-wide">Laporan & Ekspor</h1>
        <p className="text-sm text-mutedgray">PDF lengkap dengan logo gym, judul, periode, ringkasan total, & tanda tangan pemilik.</p>
      </div>

      <Panel className="p-5 grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
        <div>
          <label className="mb-1 block text-xs text-mutedgray">Jenis Laporan</label>
          <select value={selected} onChange={(e) => setSelected(e.target.value)} className="w-full rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm text-offwhite">
            {REPORT_TYPES.map((r) => (
              <option key={r.id} value={r.id}>{r.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs text-mutedgray">Label Periode</label>
          <input value={periodLabel} onChange={(e) => setPeriodLabel(e.target.value)} className="w-full rounded-lg border border-darkgray bg-midnight px-3 py-2 text-sm text-offwhite" />
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() =>
              exportReportPdf({
                gymName: db.settings.gymName,
                gymAddress: db.settings.address,
                title: ds.title,
                periodLabel,
                headers: ds.headers,
                rows: ds.rows,
                summaryItems: ds.summary,
              })
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-limeaccent px-3.5 py-2 text-xs font-bold text-midnight"
          >
            <FileText className="h-4 w-4" /> Unduh PDF
          </button>
          <button onClick={() => exportToExcel(`${selected}.xlsx`, ds.title, ds.headers, ds.rows)} className="inline-flex items-center gap-1.5 rounded-lg border border-darkgray bg-midnight px-3.5 py-2 text-xs font-semibold hover:bg-darkgray">
            <FileSpreadsheet className="h-4 w-4" /> Excel
          </button>
          <button onClick={() => exportToCsv(`${selected}.csv`, ds.headers, ds.rows)} className="inline-flex items-center gap-1.5 rounded-lg border border-darkgray bg-midnight px-3.5 py-2 text-xs font-semibold hover:bg-darkgray">
            <Download className="h-4 w-4" /> CSV
          </button>
        </div>
      </Panel>

      <Panel className="overflow-hidden">
        <div className="p-4 border-b border-darkgray flex justify-between items-center">
          <h2 className="font-display text-xl font-bold uppercase">{ds.title}</h2>
          <span className="text-xs text-mutedgray">{ds.rows.length} baris</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-midnight/60 uppercase text-mutedgray">
              <tr>{ds.headers.map((h) => <th key={h} className="px-4 py-2.5">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-darkgray">
              {ds.rows.slice(0, 15).map((r, i) => (
                <tr key={i}>{r.map((cell, ci) => <td key={ci} className="px-4 py-2.5">{cell}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
};
