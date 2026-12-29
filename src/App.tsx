import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider, useApp } from '@/context/AppContext';
import { ToastContainer } from '@/components/ui/Components';
import { AdminLayout } from '@/components/AdminLayout';
import { LoginPage } from '@/pages/LoginPage';
import { KioskPage } from '@/pages/KioskPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { MembersPage } from '@/pages/MembersPage';
import { MemberDetailPage } from '@/pages/MemberDetailPage';
import { MembershipsPage } from '@/pages/MembershipsPage';
import { DailyVisitorsPage } from '@/pages/DailyVisitorsPage';
import { AttendancePage } from '@/pages/AttendancePage';
import { ExpensesPage, TransactionsPage } from '@/pages/FinancePages';
import { StatisticsPage } from '@/pages/StatisticsPage';
import { ReportsPage } from '@/pages/ReportsPage';
import { AdminProfilePage, AuditLogsPage, NotificationsPage, SettingsPage } from '@/pages/SystemPages';
import { MemberPortalPage } from '@/pages/MemberPortalPage';

const RequireAdmin: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { adminUser } = useApp();
  if (!adminUser) return <Navigate to="/login" replace />;
  return <>{children}</>;
};

export const App: React.FC = () => (
  <AppProvider>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/kiosk" element={<KioskPage />} />
        <Route path="/member" element={<MemberPortalPage />} />

        <Route
          path="/admin"
          element={
            <RequireAdmin>
              <AdminLayout />
            </RequireAdmin>
          }
        >
          <Route index element={<DashboardPage />} />
          <Route path="members" element={<MembersPage />} />
          <Route path="members/:id" element={<MemberDetailPage />} />
          <Route path="memberships" element={<MembershipsPage />} />
          <Route path="daily-visitors" element={<DailyVisitorsPage />} />
          <Route path="attendance" element={<AttendancePage />} />
          <Route path="transactions" element={<TransactionsPage mode="all" />} />
          <Route path="income" element={<TransactionsPage mode="income" />} />
          <Route path="expenses" element={<ExpensesPage />} />
          <Route path="statistics" element={<StatisticsPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="audit-logs" element={<AuditLogsPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="profile" element={<AdminProfilePage />} />
        </Route>

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
      <ToastContainer />
    </BrowserRouter>
  </AppProvider>
);

export default App;
