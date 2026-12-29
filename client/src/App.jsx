// All client routes: public pages, logged-in pages (AppLayout + ProtectedRoute) and the admin area
// (AdminLayout + AdminRoute).
import { Navigate, Route, Routes } from 'react-router-dom'
import AdminRoute from './components/AdminRoute.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import AdminLayout from './components/admin/AdminLayout.jsx'
import AppLayout from './components/layout/AppLayout.jsx'
import AdminLoginPage from './pages/AdminLoginPage.jsx'
import AdminDashboardPage from './pages/admin/AdminDashboardPage.jsx'
import AdminLogsPage from './pages/admin/AdminLogsPage.jsx'
import AdminReportPage from './pages/admin/AdminReportPage.jsx'
import AdminReportsPage from './pages/admin/AdminReportsPage.jsx'
import AdminUsersPage from './pages/admin/AdminUsersPage.jsx'
import AuthPage from './pages/AuthPage.jsx'
import ChatPage from './pages/ChatPage.jsx'
import ChatWithPage from './pages/ChatWithPage.jsx'
import ForgotPasswordPage from './pages/ForgotPasswordPage.jsx'
import HomePage from './pages/HomePage.jsx'
import MatchesPage from './pages/MatchesPage.jsx'
import ProfilePage from './pages/ProfilePage.jsx'
import ProfilePreviewPage from './pages/ProfilePreviewPage.jsx'
import PublicProfilePage from './pages/PublicProfilePage.jsx'
import ResetPasswordPage from './pages/ResetPasswordPage.jsx'
import SearchPage from './pages/SearchPage.jsx'
import StatusPage from './pages/StatusPage.jsx'
import VerifyEmailPage from './pages/VerifyEmailPage.jsx'

export default function App() {
  return (
    <Routes>
      {/* public pages, no navigation bar */}
      <Route path="/auth" element={<AuthPage />} />
      <Route path="/status" element={<StatusPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />

      {/* logged-in pages share AppLayout (top navigation) */}
      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/" element={<HomePage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/profile/preview" element={<ProfilePreviewPage />} />
        <Route path="/users/:id" element={<PublicProfilePage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/matches" element={<MatchesPage />} />
        <Route path="/chat/with/:userId" element={<ChatWithPage />} />
        <Route path="/chat/:matchId?" element={<ChatPage />} />
      </Route>

      {/* admin */}
      <Route path="/admin/login" element={<AdminLoginPage />} />
      <Route
        path="/admin"
        element={
          <AdminRoute>
            <AdminLayout />
          </AdminRoute>
        }
      >
        <Route index element={<AdminDashboardPage />} />
        <Route path="users" element={<AdminUsersPage />} />
        <Route path="reports" element={<AdminReportsPage />} />
        <Route path="reports/:id" element={<AdminReportPage />} />
        <Route path="logs" element={<AdminLogsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
