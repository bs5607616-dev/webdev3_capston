import { Navigate, Route, Routes } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import Toasts from './components/Toasts.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import { useAuth, homeFor } from './context/AuthContext.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import DonorDashboard from './pages/DonorDashboard.jsx';
import HospitalDashboard from './pages/HospitalDashboard.jsx';
import RequestDetail from './pages/RequestDetail.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import NotFound from './pages/NotFound.jsx';

// "/" sends visitors to the right place for their role
function Home() {
  const { user, loading } = useAuth();
  if (loading) return <p className="center muted">Loading...</p>;
  return <Navigate to={user ? homeFor(user.role) : '/login'} replace />;
}

export default function App() {
  return (
    <>
      <Navbar />
      <Toasts />
      <main className="container">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          <Route element={<ProtectedRoute roles={['donor']} />}>
            <Route path="/donor" element={<DonorDashboard />} />
          </Route>

          <Route element={<ProtectedRoute roles={['hospital']} />}>
            <Route path="/hospital" element={<HospitalDashboard />} />
          </Route>

          <Route element={<ProtectedRoute roles={['hospital', 'admin']} />}>
            <Route path="/hospital/requests/:id" element={<RequestDetail />} />
          </Route>

          <Route element={<ProtectedRoute roles={['admin']} />}>
            <Route path="/admin" element={<AdminDashboard />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </>
  );
}
