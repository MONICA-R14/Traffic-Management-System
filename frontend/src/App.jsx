import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider }         from './components/ui/Toast';
import { ModalProvider }         from './components/ui/Modal';
import { ConfirmProvider }       from './components/ui/ConfirmDialog';

import PrivateRoute              from './components/PrivateRoute';
import Sidebar                   from './components/Sidebar';
import Topbar                    from './components/Topbar';
import Login                     from './pages/Login';
import Register                  from './pages/Register';
import PublicLookup              from './pages/PublicLookup';
import AdminDashboard            from './pages/admin/AdminDashboard';
import AdminChallans            from './pages/admin/AdminChallans';
import AdminVehicles            from './pages/admin/AdminVehicles';
import AdminOfficers            from './pages/admin/AdminOfficers';
import AdminDisputes            from './pages/admin/AdminDisputes';
import AdminAnalytics           from './pages/admin/AdminAnalytics';
import AdminSettings            from './pages/admin/AdminSettings';
import OfficerActivity          from './pages/admin/OfficerActivity';
import OfficerDashboard          from './pages/officer/OfficerDashboard';
import IssueChallan              from './pages/officer/IssueChallan';
import MyChallans                from './pages/officer/MyChallans';
import VehicleLookup             from './pages/officer/VehicleLookup';
import OfficerShifts             from './pages/officer/OfficerShifts';
import UserDashboard             from './pages/user/UserDashboard';
import MyVehicles               from './pages/user/MyVehicles';
import UserMyChallans           from './pages/user/MyChallans';
import PayFines                 from './pages/user/PayFines';
import DisputeChallan           from './pages/user/DisputeChallan';
import PaymentHistory           from './pages/user/PaymentHistory';

// Layout wraps all authenticated pages with the sidebar
function AppLayout() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        height: '100vh', color: 'var(--text2)', fontSize: 14,
      }}>
        Loading…
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  return (
    <div className="app-shell">
      <Sidebar />
      <Topbar />
      <main className="main">
        <Routes>
          {/* Admin routes */}
          <Route element={<PrivateRoute allowedRole="admin" />}>
            <Route path="/admin/dashboard"  element={<AdminDashboard />} />
            <Route path="/admin/challans"   element={<AdminChallans />} />
            <Route path="/admin/vehicles"   element={<AdminVehicles />} />
            <Route path="/admin/officers"   element={<AdminOfficers />} />
            <Route path="/admin/disputes"   element={<AdminDisputes />} />
            <Route path="/admin/analytics"        element={<AdminAnalytics />} />
            <Route path="/admin/officer-activity" element={<OfficerActivity />} />
            <Route path="/admin/settings"         element={<AdminSettings />} />
          </Route>

          {/* Officer routes */}
          <Route element={<PrivateRoute allowedRole="officer" />}>
            <Route path="/officer/dashboard"     element={<OfficerDashboard />} />
            <Route path="/officer/issue-challan" element={<IssueChallan />} />
            <Route path="/officer/challans"      element={<MyChallans />} />
            <Route path="/officer/lookup"        element={<VehicleLookup />} />
            <Route path="/officer/shifts"        element={<OfficerShifts />} />
          </Route>

          {/* User routes */}
          <Route element={<PrivateRoute allowedRole="user" />}>
            <Route path="/user/dashboard" element={<UserDashboard />} />
            <Route path="/user/vehicles"  element={<MyVehicles />} />
            <Route path="/user/challans"  element={<UserMyChallans />} />
            <Route path="/user/pay"       element={<PayFines />} />
            <Route path="/user/dispute"   element={<DisputeChallan />} />
            <Route path="/user/payments"  element={<PaymentHistory />} />
          </Route>

          {/* Unknown app path */}
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </main>
    </div>
  );
}

function Placeholder({ title }) {
  return (
    <div>
      <div className="ph">
        <h1>{title}</h1>
        <p>Full implementation coming in the next prompt.</p>
      </div>
      <div className="card">
        <div className="empty">
          <div className="ei">🚧</div>
          <p>This page is a placeholder. Data and actions will be wired here.</p>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <ModalProvider>
            <ConfirmProvider>
              <Routes>
                <Route path="/login"    element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/lookup"  element={<PublicLookup />} />
                <Route path="/"        element={<Navigate to="/login" replace />} />
                <Route path="/*"      element={<AppLayout />} />
              </Routes>
            </ConfirmProvider>
          </ModalProvider>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
