import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowDownCircle,
  ArrowUpCircle,
  BarChart3,
  Bell,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  CreditCard,
  Dumbbell,
  FileText,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Receipt,
  Settings,
  Sun,
  UserCircle,
  UserPlus,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';

interface NavGroup {
  title: string;
  items: { to: string; label: string; icon: React.ReactNode; end?: boolean; external?: boolean }[];
}

export const AdminLayout: React.FC = () => {
  const {
    db,
    theme,
    toggleTheme,
    isOnline,
    isDemoMode,
    adminUser,
    logoutAdmin,
  } = useApp();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const unreadCount = db.notifications.filter((n) => n.recipientRole === 'admin' && !n.isRead).length;

  const groups: NavGroup[] = [
    {
      title: 'MENU UTAMA',
      items: [
        { to: '/admin', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
        { to: '/kiosk', label: 'Buka Absensi', icon: <ClipboardCheck className="h-4 w-4" /> },
      ],
    },
    {
      title: 'MANAJEMEN',
      items: [
        { to: '/admin/members', label: 'Data Member', icon: <Users className="h-4 w-4" /> },
        { to: '/admin/memberships', label: 'Membership', icon: <CreditCard className="h-4 w-4" /> },
        { to: '/admin/daily-visitors', label: 'Pengunjung Harian', icon: <UserPlus className="h-4 w-4" /> },
        { to: '/admin/attendance', label: 'Riwayat Absensi', icon: <History className="h-4 w-4" /> },
      ],
    },
    {
      title: 'KEUANGAN',
      items: [
        { to: '/admin/transactions', label: 'Transaksi', icon: <Receipt className="h-4 w-4" /> },
        { to: '/admin/income', label: 'Pemasukan', icon: <ArrowDownCircle className="h-4 w-4" /> },
        { to: '/admin/expenses', label: 'Pengeluaran', icon: <ArrowUpCircle className="h-4 w-4" /> },
      ],
    },
    {
      title: 'ANALISIS',
      items: [
        { to: '/admin/statistics', label: 'Statistik', icon: <BarChart3 className="h-4 w-4" /> },
        { to: '/admin/reports', label: 'Laporan', icon: <FileText className="h-4 w-4" /> },
      ],
    },
    {
      title: 'SISTEM',
      items: [
        { to: '/admin/notifications', label: 'Notifikasi', icon: <Bell className="h-4 w-4" /> },
        { to: '/admin/audit-logs', label: 'Log Aktivitas', icon: <Activity className="h-4 w-4" /> },
        { to: '/admin/settings', label: 'Pengaturan', icon: <Settings className="h-4 w-4" /> },
        { to: '/admin/profile', label: 'Profil Admin', icon: <UserCircle className="h-4 w-4" /> },
      ],
    },
  ];

  const handleLogout = async () => {
    await logoutAdmin();
    navigate('/login');
  };

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b border-gray-200 dark:border-darkgray px-4">
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-limeaccent text-midnight">
            <Dumbbell className="h-5 w-5" />
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <p className="truncate font-display text-xl font-extrabold uppercase tracking-wider leading-none">
                {db.settings.gymName}
              </p>
              <p className="text-[10px] uppercase tracking-[0.18em] text-mutedgray">Admin Panel</p>
            </div>
          )}
        </div>
        {isMobile ? (
          <button onClick={() => setMobileOpen(false)} className="text-mutedgray hover:text-offwhite">
            <X className="h-5 w-5" />
          </button>
        ) : (
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="hidden rounded-lg p-1 text-mutedgray hover:bg-gray-100 dark:hover:bg-darkgray lg:block"
            aria-label="Perkecil Sidebar"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {groups.map((g) => (
          <div key={g.title}>
            {(!collapsed || isMobile) && (
              <p className="mb-1.5 px-2.5 text-[10px] font-semibold tracking-[0.16em] text-mutedgray uppercase">
                {g.title}
              </p>
            )}
            <div className="space-y-0.5">
              {g.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-limeaccent text-midnight font-semibold'
                        : 'text-gray-600 dark:text-mutedgray hover:bg-gray-100 dark:hover:bg-darkgray hover:text-midnight dark:hover:text-offwhite'
                    }`
                  }
                  title={collapsed && !isMobile ? item.label : undefined}
                >
                  <span className="shrink-0">{item.icon}</span>
                  {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
                  {item.to === '/admin/notifications' && unreadCount > 0 && (!collapsed || isMobile) && (
                    <span className="ml-auto rounded-full bg-dangerred px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                      {unreadCount}
                    </span>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-gray-200 dark:border-darkgray p-3">
        <button
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium text-dangerred hover:bg-dangerred/10"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {(!collapsed || isMobile) && <span>Keluar</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-offwhite text-midnight dark:bg-midnight dark:text-offwhite overflow-x-hidden">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col border-r border-gray-200 dark:border-darkgray bg-white dark:bg-charcoal transition-all duration-200 sticky top-0 h-screen shrink-0 ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 w-64 max-w-[82vw] bg-white dark:bg-charcoal border-r border-gray-200 dark:border-darkgray h-full">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-gray-200 dark:border-darkgray bg-white/90 dark:bg-charcoal/90 px-4 backdrop-blur-md lg:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-mutedgray hover:bg-gray-100 dark:hover:bg-darkgray lg:hidden"
              aria-label="Buka Menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{adminUser?.fullName || 'Admin EnegmaGym'}</p>
              <p className="truncate text-[11px] text-mutedgray">
                Zona Waktu: WIB (Asia/Jakarta){isDemoMode ? ' • Mode Demo Lokal' : ' • Terhubung Supabase'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
                isOnline
                  ? 'border-successgreen/30 bg-successgreen/10 text-successgreen'
                  : 'border-dangerred/30 bg-dangerred/10 text-dangerred'
              }`}
            >
              {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              {isOnline ? 'Online' : 'Offline'}
            </span>

            <button
              onClick={toggleTheme}
              className="rounded-lg border border-gray-200 dark:border-darkgray p-2 text-mutedgray hover:text-midnight dark:hover:text-offwhite"
              aria-label="Ganti Tema"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <NavLink
              to="/admin/notifications"
              className="relative rounded-lg border border-gray-200 dark:border-darkgray p-2 text-mutedgray hover:text-midnight dark:hover:text-offwhite"
              aria-label="Notifikasi"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-dangerred px-1 text-[10px] font-bold text-white tabular-nums">
                  {unreadCount}
                </span>
              )}
            </NavLink>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
