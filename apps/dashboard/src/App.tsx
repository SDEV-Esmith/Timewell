import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { BusinessProvider, useBusiness } from "./context/BusinessContext";
import Login from "./pages/Login";
import AcceptInvitation from "./pages/AcceptInvitation";
import Dashboard from "./pages/Dashboard";
import { AuthProvider, useAuth } from "./context/AuthContext";
import "./App.css";
import DashboardLayout from "./components/layout/DashboardLayout";
import Appointments from "./pages/Appointments";
import Calendar from "./pages/Calendar";
import Customers from "./pages/Customers";
import Employees from "./pages/Employees";
import Services from "./pages/Services";
import Settings from "./pages/Settings";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import NewAppointment from "./pages/NewAppointment";
import VerifyEmail from "./pages/VerifyEmail";
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) return <p>Checking authentication...</p>;

  return user ? children : <Navigate to="/login" replace />;
}

function OwnerRoute({ children }: { children: React.ReactNode }) {
  const { activeBusiness, loading } = useBusiness();

  if (loading) return <p>Checking business access...</p>;

  const isOwner =
    activeBusiness?.memberships.some(
      (membership) => membership.role === "OWNER",
    ) ?? false;

  return isOwner ? children : <Navigate to="/dashboard" replace />;
}

function AppContent() {
  const { user, loading } = useAuth();

  if (loading) return <p>Checking authentication...</p>;

  return (
    <Routes>
      <Route
        path="/login"
        element={user ? <Navigate to="/dashboard" replace /> : <Login />}
      />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/accept-invitation" element={<AcceptInvitation />} />
      <Route path="/verify-email" element={<VerifyEmail />} />

      <Route
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/appointments" element={<Appointments />} />
        <Route path="/calendar" element={<Calendar />} />
        <Route path="/customers" element={<Customers />} />
        <Route path="/employees" element={<Employees />} />
        <Route path="/services" element={<Services />} />
        <Route path="/appointments/new" element={<NewAppointment />} />
        <Route
          path="/settings"
          element={
            <OwnerRoute>
              <Settings />
            </OwnerRoute>
          }
        />
      </Route>

      <Route
        path="*"
        element={<Navigate to={user ? "/dashboard" : "/login"} replace />}
      />
    </Routes>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <BusinessProvider>
          <AppContent />
        </BusinessProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
