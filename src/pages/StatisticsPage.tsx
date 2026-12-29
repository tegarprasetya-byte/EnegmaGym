import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '@/context/AppContext';
import { Panel } from '@/components/ui/Components';
import { formatRupiah, getWibTimeStr, getWibTodayStr, PAYMENT_METHOD_LABELS } from '@/utils/format';
import { addDaysYmd, diffDaysYmd } from '@/utils/membership';

const COLORS = ['#C6F432', '#22C55E', '#F59E0B', '#3B82F6', '#9299A5'];

export const StatisticsPage: React.FC = () => {
  const { db, membersComputed } = useApp();
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly' | 'yearly'>('monthly');
  const today = getWibTodayStr();

  const analytics = useMemo(() => {
    const startCut =
      period === 'daily'
        ? today
        : period === 'weekly'
          ? addDaysYmd(today, -6)
          : period === 'monthly'
            ? addDaysYmd(today, -29)
            : addDaysYmd(today, -364);

    const txInPeriod = db.transactions.filter(
      (t) => (t.paidAt || t.createdAt).slice(0, 10) >= startCut
    );
    const expInPeriod = db.expenses.filter((e) => e.expenseDate >= startCut);
    const attInPeriod = db.attendance.filter((a) => a.visitDate >= startCut && a.status !== 'cancelled');

    const netIncome =
      txInPeriod.filter((t) => t.paymentStatus === 'succeeded').reduce((s, t) => s + t.amount, 0) -
      txInPeriod.filter((t) => t.paymentStatus === 'refunded').reduce((s, t) => s + t.amount, 0);
    const totalExpense = expInPeriod.reduce((s, e) => s + e.amount, 0);

    // Distribusi metode pembayaran (Donut)
    const pmMap: Record<string, number> = {};
    txInPeriod
      .filter((t) => t.paymentStatus === 'succeeded')
      .forEach((t) => {
        const label = PAYMENT_METHOD_LABELS[t.paymentMethod];
        pmMap[label] = (pmMap[label] || 0) + t.amount;
      });
    const paymentDist = Object.entries(pmMap).map(([name, value]) => ({ name, value }));

    // Perbandingan Bulanan vs Harian (Bar)
    const monthlyVisits = attInPeriod.filter((a) => a.visitType === 'monthly_member').length;
    const dailyVisits = attInPeriod.filter((a) => a.visitType === 'daily_visitor').length;

    // Kunjungan per jam (Line)
    const hours = Array.from({ length: 17 }, (_, i) => i + 6); // 06..22 WIB
    const hourlyData = hours.map((h) => ({
      jam: `${String(h).padStart(2, '0')}.00`,
      jumlah: attInPeriod.filter(
        (a) => Number(getWibTimeStr(new Date(a.checkInAt)).split('.')[0]) === h
      ).length,
    }));

    // Heatmap hari x blok jam
    const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
    const blocks = [
      { label: '06-09', min: 6, max: 9 },
      { label: '10-13', min: 10, max: 13 },
      { label: '14-17', min: 14, max: 17 },
      { label: '18-22', min: 18, max: 22 },
    ];
    const heatmap = dayNames.map((dn, dayIdx) => ({
      day: dn,
      cells: blocks.map((b) => {
        const count = db.attendance.filter((a) => {
          if (a.status === 'cancelled') return false;
          const dIdx = new Date(`${a.visitDate}T12:00:00+07:00`).getDay();
          const hr = Number(getWibTimeStr(new Date(a.checkInAt)).split('.')[0]);
          return dIdx === dayIdx && hr >= b.min && hr <= b.max;
        }).length;
        return { label: b.label, count };
      }),
    }));

    // Member paling rajin & tidak berkunjung >= 7 hari
    const loyalMembers = [...membersComputed]
      .sort((a, b) => b.totalVisits - a.totalVisits)
      .slice(0, 5);
    const inactive7 = membersComputed.filter((m) => {
      if (m.isArchived || m.isDeactivated) return false;
      if (!m.lastVisitAt) return true;
      return diffDaysYmd(today, m.lastVisitAt.slice(0, 10)) >= 7;
    });

    // Tingkat perpanjangan
    const renewedMembers = new Set(db.memberships.filter((ms) => ms.isRenewal).map((ms) => ms.memberId));
    const renewalRate = membersComputed.length > 0 ? Math.round((renewedMembers.size / membersComputed.length) * 100) : 0;

    return {
      netIncome,
      totalExpense,
      cashDiff: netIncome - totalExpense,
      totalVisits: attInPeriod.length,
      paymentDist,
      splitData: [
        { name: 'Member Bulanan', kunjungan: monthlyVisits },
        { name: 'Pengunjung Harian', kunjungan: dailyVisits },
      ],
      hourlyData,
      heatmap,
      loyalMembers,
      inactive7,
      renewalRate,
    };
  }, [db, membersComputed, period, today]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-wide">
            Statistik & Analisis
          </h1>
          <p className="text-sm text-mutedgray">Seluruh metrik dihitung langsung dari data transaksi & absensi sebenarnya.</p>
        </div>
        <div className="flex flex-wrap gap-1 rounded-lg border border-darkgray bg-charcoal p-1">
          {[
            { id: 'daily', label: 'Harian' },
            { id: 'weekly', label: 'Mingguan' },
            { id: 'monthly', label: 'Bulanan' },
            { id: 'yearly', label: 'Tahunan' },
          ].map((p) => (
            <button
              key={p.id}
              onClick={() => setPeriod(p.id as 'daily' | 'weekly' | 'monthly' | 'yearly')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                period === p.id ? 'bg-limeaccent text-midnight' : 'text-mutedgray hover:text-offwhite'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Panel className="p-4"><p className="text-xs text-mutedgray uppercase">Pemasukan Bersih</p><p className="mt-1 font-display text-2xl font-bold text-successgreen tabular-nums">{formatRupiah(analytics.netIncome)}</p></Panel>
        <Panel className="p-4"><p className="text-xs text-mutedgray uppercase">Pengeluaran</p><p className="mt-1 font-display text-2xl font-bold text-dangerred tabular-nums">{formatRupiah(analytics.totalExpense)}</p></Panel>
        <Panel className="p-4"><p className="text-xs text-mutedgray uppercase">Selisih Kas</p><p className="mt-1 font-display text-2xl font-bold text-limeaccent tabular-nums">{formatRupiah(analytics.cashDiff)}</p></Panel>
        <Panel className="p-4"><p className="text-xs text-mutedgray uppercase">Tingkat Perpanjangan</p><p className="mt-1 font-display text-2xl font-bold text-offwhite tabular-nums">{analytics.renewalRate}%</p></Panel>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Panel className="p-4">
          <h2 className="font-display text-xl font-bold uppercase mb-3">Line Chart — Kunjungan per Jam (WIB)</h2>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={analytics.hourlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#242830" />
                <XAxis dataKey="jam" stroke="#9299A5" fontSize={11} />
                <YAxis stroke="#9299A5" fontSize={11} allowDecimals={false} />
                <Tooltip contentStyle={{ backgroundColor: '#171A20', border: '1px solid #242830' }} />
                <Line type="monotone" dataKey="jumlah" name="Kunjungan" stroke="#C6F432" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel className="p-4">
          <h2 className="font-display text-xl font-bold uppercase mb-3">Donut Chart — Distribusi Metode Pembayaran</h2>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={analytics.paymentDist} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={4}>
                  {analytics.paymentDist.map((_, idx) => (
                    <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v: number) => formatRupiah(v)} contentStyle={{ backgroundColor: '#171A20', border: '1px solid #242830' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel className="p-4">
          <h2 className="font-display text-xl font-bold uppercase mb-3">Bar Chart — Bulanan vs Harian</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.splitData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#242830" />
                <XAxis dataKey="name" stroke="#9299A5" fontSize={12} />
                <YAxis stroke="#9299A5" fontSize={12} allowDecimals={false} />
                <Tooltip contentStyle={{ backgroundColor: '#171A20', border: '1px solid #242830' }} />
                <Bar dataKey="kunjungan" fill="#22C55E" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel className="p-4">
          <h2 className="font-display text-xl font-bold uppercase mb-3">Heatmap Kunjungan (Hari × Jam)</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-center text-xs">
              <thead>
                <tr className="text-mutedgray">
                  <th className="py-1 text-left">Hari</th>
                  <th>06–09</th>
                  <th>10–13</th>
                  <th>14–17</th>
                  <th>18–22</th>
                </tr>
              </thead>
              <tbody>
                {analytics.heatmap.map((row) => (
                  <tr key={row.day}>
                    <td className="py-1 text-left font-semibold">{row.day}</td>
                    {row.cells.map((c) => {
                      const intensity =
                        c.count === 0
                          ? 'bg-midnight text-mutedgray'
                          : c.count === 1
                            ? 'bg-limeaccent/25 text-limeaccent'
                            : 'bg-limeaccent text-midnight font-bold';
                      return (
                        <td key={c.label} className="p-1">
                          <div className={`rounded-md py-2 tabular-nums ${intensity}`}>{c.count}</div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Panel className="p-4">
          <h2 className="font-display text-xl font-bold uppercase mb-3">Member Paling Rajin</h2>
          <div className="divide-y divide-darkgray text-sm">
            {analytics.loyalMembers.map((m, idx) => (
              <div key={m.id} className="flex justify-between py-2">
                <span><strong className="text-limeaccent mr-2">#{idx + 1}</strong>{m.fullName}</span>
                <span className="font-bold tabular-nums">{m.totalVisits} kunjungan</span>
              </div>
            ))}
          </div>
        </Panel>
        <Panel className="p-4">
          <h2 className="font-display text-xl font-bold uppercase mb-3">Tidak Berkunjung ≥ 7 Hari ({analytics.inactive7.length})</h2>
          <div className="divide-y divide-darkgray text-sm">
            {analytics.inactive7.slice(0, 5).map((m) => (
              <div key={m.id} className="flex justify-between py-2">
                <span>{m.fullName}</span>
                <span className="text-xs text-warningorange">
                  {m.lastVisitAt ? `Terakhir ${m.lastVisitAt.slice(0, 10)}` : 'Belum pernah absen'}
                </span>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
};
