import { BrowserRouter, Routes, Route, Navigate, useLocation, Outlet } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { DemoModeProvider } from "./context/DemoModeContext";
import type { Role } from "./types/auth";
import LoginPage from "./pages/LoginPage";
import AppLayout from "./layout/AppLayout";
import FarmerReportPage from "./pages/FarmerReportPage";
import AdminHomePage from "./pages/AdminHomePage";
import AdminSummaryPage from "./pages/AdminSummaryPage";
import AdminIncidentsPage from "./pages/AdminIncidentsPage";
import ChatPage from "./pages/ChatPage";

function ProtectedRoute({
  children,
  role,
}: {
  children: React.ReactNode;
  role: Role;
}) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) {
    return <Navigate to={user.role === "ADMIN" ? "/admin" : "/farmer/report"} replace />;
  }
  return <>{children}</>;
}

function AuthenticatedRoute({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function AdminRoute() {
  return (
    <ProtectedRoute role="ADMIN">
      <DemoModeProvider>
        <Outlet />
      </DemoModeProvider>
    </ProtectedRoute>
  );
}

function AppRoutes() {
  const { user } = useAuth();
  const location = useLocation();
  return (
    <div className="flex flex-col flex-1 min-h-0 bg-[var(--bg-base)]">
      <AnimatePresence mode="wait">
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.2 }}
          className="flex flex-col flex-1 min-h-0"
        >
        <Routes location={location}>
          <Route
            path="/"
            element={
              user ? (
                <Navigate to={user.role === "ADMIN" ? "/admin" : "/farmer/report"} replace />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />
          <Route
            path="/login"
            element={
              user ? (
                <Navigate to={user.role === "ADMIN" ? "/admin" : "/farmer/report"} replace />
              ) : (
                <LoginPage />
              )
            }
          />
          <Route element={<AppLayout />}>
            <Route
              path="/farmer/report"
              element={
                <ProtectedRoute role="FARMER">
                  <FarmerReportPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/assistant"
              element={
                <AuthenticatedRoute>
                  <ChatPage />
                </AuthenticatedRoute>
              }
            />
            <Route path="/admin" element={<AdminRoute />}>
              <Route index element={<AdminHomePage />} />
              <Route path="summary" element={<AdminSummaryPage />} />
              <Route path="incidents" element={<AdminIncidentsPage />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
