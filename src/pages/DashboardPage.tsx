import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  ClipboardCheck,
  Clock,
  CreditCard,
  MessageCircle,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '@/context/AppContext';
import { Panel, PaymentBadge, StatusBadge } from '@/components/ui/Components';
import {
  applyWaTemplate,
  buildWhatsappLink,
  formatRupiah,
  formatTanggalIndo,
  getWibTimeStr,
  getWibTodayStr,
} from '@/utils/format';
import { addDaysYmd } from '@/utils/membership';

export const DashboardPage: React.FC = () => {
  const { db, membersComputed } = useApp();
  const today = getWibTodayStr();
  const thisMonthPrefix = today.slice(0, 7);

  const prevMonthDate = addDaysYmd(`${thisMonthPrefix}-01`, -1);
  const prevMonthPrefix = prevMonthDate.slice(0, 7);

  const stats = useMemo(() => {
    const activeMembers = membersComputed.filter((m) => !m.isArchived);
    const totalTerdaftar = activeMembers.length;
    const totalAktif = activeMembers.filter((m) =>
      ['active', 'expiring_soon', 'expiring_today'].includes(m.membershipStatus)
    ).length;
    const hampirHabis = activeMembers.filter((m) =>
      ['expiring_soon', 'expiring_today'].includes(m.membershipStatus)
    ).length;
    const kedaluwarsa = activeMembers.filter((m) => m.membershipStatus === 'expired').length;
    const memberBaruBulanIni = activeMembers.filter((m) =>
      m.joinDate.startsWith(thisMonthPrefix)
    ).length;

    const validAttendanceToday = db.attendance.filter(
      (a) => a.visitDate === today && a.status !== 'cancelled'
    );
    const kunjunganHariIni = validAttendanceToday.length;
    const pengunjungHarianHariIni = validAttendanceToday.filter(
      (a) => a.visitType === 'daily_visitor'
    ).length;

    const calcNetIncome = (filterFn: (tDate: string) => boolean) => {
      let succeeded = 0;
      let refunded = 0;
      db.transactions.forEach((t) => {
        const dt = (t.paidAt || t.createdAt).slice(0, 10);
        if (!filterFn(dt)) return;
        if (t.paymentStatus === 'succeeded') succeeded += t.amount;
        if (t.paymentStatus === 'refunded') refunded += t.amount;
      });
      return succeeded - refunded;
    };

    const pemasukanHariIni = calcNetIncome((d) => d === today);
    const pemasukanBulanIni = calcNetIncome((d) => d.startsWith(thisMonthPrefix));
    const pemasukanBulanLalu = calcNetIncome((d) => d.startsWith(prevMonthPrefix));

    const pengeluaranBulanIni = db.expenses
      .filter((e) => e.expenseDate.startsWith(thisMonthPrefix))
      .reduce((acc, e) => acc + e.amount, 0);

    const selisihKas = pemasukanBulanIni - pengeluaranBulanIni;
    const deltaPemasukan =
      pemasukanBulanLalu > 0
        ? Math.round(((pemasukanBulanIni - pemasukanBulanLalu) / pemasukanBulanLalu) * 100)
        : 100;

    return {
      totalTerdaftar,
      totalAktif,
      hampirHabis,
      kedaluwarsa,
      memberBaruBulanIni,
      kunjunganHariIni,
      pengunjungHarianHariIni,
      pemasukanHariIni,
      pemasukanBulanIni,
      pengeluaranBulanIni,
      selisihKas,
      deltaPemasukan,
    };
  }, [db, membersComputed, today, thisMonthPrefix, prevMonthPrefix]);

  // Data grafik kunjungan 7 hari terakhir (dari database asli)
  const visitChartData = useMemo(() => {
    const arr = [];
    for (let i = 6; i >= 0; i--) {
      const ymd = addDaysYmd(today, -i);
      const count = db.attendance.filter(
        (a) => a.visitDate === ymd && a.status !== 'cancelled'
      ).length;
      arr.push({
        tanggal: ymd.slice(5),
        kunjungan: count,
      });
    }
    return arr;
  }, [db.attendance, today]);

  // Grafik pemasukan & pengeluaran 7 hari terakhir
  const financeChartData = useMemo(() => {
    const arr = [];
    for (let i = 6; i >= 0; i--) {
      const ymd = addDaysYmd(today, -i);
      const pemasukan = db.transactions
        .filter((t) => (t.paidAt || t.createdAt).slice(0, 10) === ymd && t.paymentStatus === 'succeeded')
        .reduce((s, t) => s + t.amount, 0);
      const pengeluaran = db.expenses
        .filter((e) => e.expenseDate === ymd)
        .reduce((s, e) => s + e.amount, 0);
      arr.push({ tanggal: ymd.slice(5), pemasukan, pengeluaran });
    }
    return arr;
  }, [db.transactions, db.expenses, today]);

  // Jam & hari kunjungan paling ramai
  const peakInfo = useMemo(() => {
    const hourCounts: Record<number, number> = {};
    const dayCounts: Record<string, number> = {};
    const dayNames = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    db.attendance
      .filter((a) => a.status !== 'cancelled')
      .forEach((a) => {
        const h = Number(getWibTimeStr(new Date(a.checkInAt)).split('.')[0]);
        hourCounts[h] = (hourCounts[h] || 0) + 1;
        const dn = dayNames[new Date(`${a.visitDate}T12:00:00+07:00`).getDay()];
        dayCounts[dn] = (dayCounts[dn] || 0) + 1;
      });
    const bestHour = Object.entries(hourCounts).sort((a, b) => b[1] - a[1])[0];
    const bestDay = Object.entries(dayCounts).sort((a, b) => b[1] - a[1])[0];
    return {
      peakHour: bestHour ? `${String(bestHour[0]).padStart(2, '0')}.00 WIB (${bestHour[1]} kunj.)` : '-',
      peakDay: bestDay ? `${bestDay[0]} (${bestDay[1]} kunj.)` : '-',
    };
  }, [db.attendance]);

  const expiringSoonList = membersComputed
    .filter((m) => !m.isArchived && ['expiring_soon', 'expiring_today'].includes(m.membershipStatus))
    .slice(0, 5);

  const kpiCards = [
    { label: 'Total Member Terdaftar', value: stats.totalTerdaftar, accent: 'text-offwhite' },
    { label: 'Total Member Aktif', value: stats.totalAktif, accent: 'text-successgreen' },
    { label: 'Hampir Kedaluwarsa', value: stats.hampirHabis, accent: 'text-warningorange' },
    { label: 'Member Kedaluwarsa', value: stats.kedaluwarsa, accent: 'text-dangerred' },
    { label: 'Member Baru Bulan Ini', value: stats.memberBaruBulanIni, accent: 'text-limeaccent' },
    { label: 'Total Kunjungan Hari Ini', value: stats.kunjunganHariIni, accent: 'text-limeaccent' },
    { label: 'Pengunjung Harian Hari Ini', value: stats.pengunjungHarianHariIni, accent: 'text-offwhite' },
    { label: 'Pemasukan Hari Ini', value: formatRupiah(stats.pemasukanHariIni), accent: 'text-successgreen' },
    { label: 'Pemasukan Bulan Ini', value: formatRupiah(stats.pemasukanBulanIni), accent: 'text-successgreen', sub: `${stats.deltaPemasukan >= 0 ? '+' : ''}${stats.deltaPemasukan}% vs bln lalu` },
    { label: 'Pengeluaran Bulan Ini', value: formatRupiah(stats.pengeluaranBulanIni), accent: 'text-dangerred' },
    { label: 'Selisih Kas Bulan Ini', value: formatRupiah(stats.selisihKas), accent: stats.selisihKas >= 0 ? 'text-limeaccent' : 'text-dangerred' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-wide">
            Dashboard Operasional
          </h1>
          <p className="text-sm text-mutedgray">Ringkasan real-time per {formatTanggalIndo(today)}</p>
        </div>

        {/* Tombol akses cepat */}
        <div className="flex flex-wrap gap-2">
          <Link to="/admin/members?action=add" className="inline-flex items-center gap-1.5 rounded-lg bg-limeaccent px-3 py-2 text-xs font-bold text-midnight hover:opacity-90">
            <UserPlus className="h-4 w-4" /> Tambah Member
          </Link>
          <Link to="/admin/memberships" className="inline-flex items-center gap-1.5 rounded-lg border border-darkgray bg-charcoal px-3 py-2 text-xs font-semibold text-offwhite hover:bg-darkgray">
            <CreditCard className="h-4 w-4" /> Perpanjang
          </Link>
          <Link to="/admin/daily-visitors" className="inline-flex items-center gap-1.5 rounded-lg border border-darkgray bg-charcoal px-3 py-2 text-xs font-semibold text-offwhite hover:bg-darkgray">
            <Users className="h-4 w-4" /> Pengunjung Harian
          </Link>
          <Link to="/admin/expenses" className="inline-flex items-center gap-1.5 rounded-lg border border-darkgray bg-charcoal px-3 py-2 text-xs font-semibold text-offwhite hover:bg-darkgray">
            <Wallet className="h-4 w-4" /> Catat Pengeluaran
          </Link>
          <Link to="/kiosk" className="inline-flex items-center gap-1.5 rounded-lg border border-limeaccent/50 bg-limeaccent/10 px-3 py-2 text-xs font-semibold text-limeaccent hover:bg-limeaccent/20">
            <ClipboardCheck className="h-4 w-4" /> Buka Absensi
          </Link>
        </div>
      </div>

      {/* 11 Kartu Statistik */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
        {kpiCards.map((c) => (
          <Panel key={c.label} className="p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-mutedgray">{c.label}</p>
            <p className={`mt-1.5 font-display text-3xl font-extrabold tabular-nums ${c.accent}`}>{c.value}</p>
            {c.sub && (
              <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-mutedgray">
                {stats.deltaPemasukan >= 0 ? (
                  <ArrowUpRight className="h-3.5 w-3.5 text-successgreen" />
                ) : (
                  <ArrowDownRight className="h-3.5 w-3.5 text-dangerred" />
                )}
                {c.sub}
              </p>
            )}
          </Panel>
        ))}
        <Panel className="p-4 flex flex-col justify-between">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-mutedgray">Puncak Operasional</p>
            <div className="mt-2 flex items-center gap-1.5 text-xs">
              <Clock className="h-3.5 w-3.5 text-limeaccent" />
              <span className="truncate font-semibold">{peakInfo.peakHour}</span>
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-xs">
              <Activity className="h-3.5 w-3.5 text-limeaccent" />
              <span className="truncate font-semibold">{peakInfo.peakDay}</span>
            </div>
          </div>
        </Panel>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Panel className="p-4">
          <h2 className="font-display text-xl font-bold uppercase tracking-wide mb-3">
            Grafik Kunjungan (7 Hari Terakhir)
          </h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={visitChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#242830" />
                <XAxis dataKey="tanggal" stroke="#9299A5" fontSize={12} />
                <YAxis stroke="#9299A5" fontSize={12} allowDecimals={false} />
                <Tooltip contentStyle={{ backgroundColor: '#171A20', border: '1px solid #242830', borderRadius: 8 }} />
                <Area type="monotone" dataKey="kunjungan" name="Kunjungan" stroke="#C6F432" fill="#C6F432" fillOpacity={0.18} strokeWidth={2.5} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel className="p-4">
          <h2 className="font-display text-xl font-bold uppercase tracking-wide mb-3">
            Pemasukan vs Pengeluaran (7 Hari)
          </h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={financeChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#242830" />
                <XAxis dataKey="tanggal" stroke="#9299A5" fontSize={12} />
                <YAxis stroke="#9299A5" fontSize={11} tickFormatter={(v) => `${Math.round(v / 1000)}rb`} />
                <Tooltip
                  formatter={(v: number) => formatRupiah(v)}
                  contentStyle={{ backgroundColor: '#171A20', border: '1px solid #242830', borderRadius: 8 }}
                />
                <Bar dataKey="pemasukan" name="Pemasukan" fill="#22C55E" radius={[4, 4, 0, 0]} />
                <Bar dataKey="pengeluaran" name="Pengeluaran" fill="#EF4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>

      {/* Lists Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Panel className="p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-xl font-bold uppercase tracking-wide">Absensi Terbaru</h2>
            <Link to="/admin/attendance" className="text-xs text-limeaccent hover:underline">Lihat semua</Link>
          </div>
          <div className="divide-y divide-gray-200 dark:divide-darkgray">
            {db.attendance.slice(0, 5).map((a) => (
              <div key={a.id} className="flex items-center justify-between py-2.5 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{a.visitorNameSnapshot}</p>
                  <p className="text-[11px] text-mutedgray">
                    {a.visitType === 'monthly_member' ? `Member #${a.memberCodeSnapshot}` : 'Pengunjung Harian'}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-xs text-limeaccent tabular-nums">
                  {getWibTimeStr(new Date(a.checkInAt))} WIB
                </span>
              </div>
            ))}
          </div>
        </Panel>

        <Panel className="p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-xl font-bold uppercase tracking-wide flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 text-warningorange" /> Hampir Berakhir
            </h2>
            <Link to="/admin/members?status=expiring_soon" className="text-xs text-limeaccent hover:underline">Semua</Link>
          </div>
          <div className="divide-y divide-gray-200 dark:divide-darkgray">
            {expiringSoonList.length === 0 ? (
              <p className="py-6 text-center text-xs text-mutedgray">Tidak ada member hampir berakhir.</p>
            ) : (
              expiringSoonList.map((m) => {
                const msg = applyWaTemplate(db.settings.waTemplateReminder, {
                  nama: m.fullName,
                  gym: db.settings.gymName,
                  tanggal_berakhir: formatTanggalIndo(m.membershipEndDate),
                  harga_bulanan: db.settings.monthlyPrice,
                  harga_harian: db.settings.dailyTicketPrice,
                });
                return (
                  <div key={m.id} className="flex items-center justify-between gap-2 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{m.fullName}</p>
                      <div className="mt-0.5 flex items-center gap-2">
                        <StatusBadge status={m.membershipStatus} />
                        <span className="text-[11px] text-mutedgray tabular-nums">
                          {m.daysRemaining === 0 ? 'Hari ini' : `${m.daysRemaining} hari`}
                        </span>
                      </div>
                    </div>
                    <a
                      href={buildWhatsappLink(m.whatsapp, msg)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-successgreen/15 px-2.5 py-1.5 text-xs font-semibold text-successgreen hover:bg-successgreen/25"
                    >
                      <MessageCircle className="h-3.5 w-3.5" /> WA
                    </a>
                  </div>
                );
              })
            )}
          </div>
        </Panel>

        <Panel className="p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-xl font-bold uppercase tracking-wide">Transaksi Terbaru</h2>
            <Link to="/admin/transactions" className="text-xs text-limeaccent hover:underline">Lihat semua</Link>
          </div>
          <div className="divide-y divide-gray-200 dark:divide-darkgray">
            {db.transactions.slice(0, 5).map((t) => (
              <div key={t.id} className="flex items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{t.customerName}</p>
                  <p className="text-[11px] text-mutedgray">{t.invoiceNo}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-sm font-bold tabular-nums">{formatRupiah(t.amount)}</p>
                  <PaymentBadge status={t.paymentStatus} />
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
};
