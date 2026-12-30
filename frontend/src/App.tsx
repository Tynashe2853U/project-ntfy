import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import PublicLoanFormPage from './pages/PublicLoanFormPage';
import AdminLoginPage from './pages/AdminLoginPage';
import AdminBackofficePage from './pages/AdminBackofficePage';
import LeadDetailPage from './pages/LeadDetailPage';

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<PublicLoanFormPage />} />
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route
          path="/admin"
          element={
            <ProtectedRoute>
              <AdminBackofficePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/leads/:id"
          element={
            <ProtectedRoute>
              <LeadDetailPage />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}
