import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import DashboardPage from './pages/DashboardPage';
import RoomsPage from './pages/RoomsPage';
import RoomDetailPage from './pages/RoomDetailPage';
import TenantsPage from './pages/TenantsPage';
import UsersPage from './pages/UsersPage';
import ProfilePage from './pages/ProfilePage';
import MyRoomPage from './pages/MyRoomPage';

// Chặn truy cập theo vai trò ở giao diện (back-end vẫn kiểm tra lại)
function Protected({ roles, children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="center-page">Đang tải...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

function HomeRedirect() {
  const { user } = useAuth();
  if (user?.role === 'tenant') return <Navigate to="/my-room" replace />;
  if (user?.role === 'admin') return <Navigate to="/users" replace />;
  return <Navigate to="/dashboard" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      <Route element={<Protected><Layout /></Protected>}>
        <Route index element={<HomeRedirect />} />
        <Route path="dashboard" element={<Protected roles={['landlord', 'admin']}><DashboardPage /></Protected>} />
        <Route path="rooms" element={<Protected roles={['landlord', 'admin']}><RoomsPage /></Protected>} />
        <Route path="rooms/:id" element={<Protected roles={['landlord', 'admin']}><RoomDetailPage /></Protected>} />
        <Route path="tenants" element={<Protected roles={['landlord', 'admin']}><TenantsPage /></Protected>} />
        <Route path="users" element={<Protected roles={['admin']}><UsersPage /></Protected>} />
        <Route path="my-room" element={<Protected roles={['tenant']}><MyRoomPage /></Protected>} />
        <Route path="profile" element={<ProfilePage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
