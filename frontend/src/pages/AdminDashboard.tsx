import { useEffect } from "react";
import { motion } from "framer-motion";
import AppHeader from "../components/AppHeader";
import MetricsBlock from "../components/MetricsBlock";
import BureaucracySection from "../components/BureaucracySection";
import DroneSection from "../components/DroneSection";
import { useAuth } from "../context/AuthContext";
import { DemoModeProvider, useDemoMode } from "../context/DemoModeContext";
import { trackMetric } from "../api/client";

function AdminDashboardContent() {
  const { user } = useAuth();
  const { demoMode, setDemoMode } = useDemoMode();

  useEffect(() => {
    if (user) {
      trackMetric("page_view", user.role, user.username, { page: "admin" });
    }
  }, [user]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="min-h-screen bg-stone-50"
    >
      <AppHeader />
      <main className="max-w-3xl mx-auto px-6 py-8 space-y-6">
        <div className="flex flex-wrap items-center gap-4">
          <h2 className="text-base font-medium text-stone-800">Admin Dashboard</h2>
          <label className="flex items-center gap-2 text-sm text-stone-600 cursor-pointer">
            <input
              type="checkbox"
              checked={demoMode}
              onChange={(e) => setDemoMode(e.target.checked)}
              className="rounded border-stone-300 text-stone-700 focus:ring-stone-500"
            />
            Demo Mode
          </label>
        </div>
        <MetricsBlock />
        <BureaucracySection />
        <DroneSection />
      </main>
    </motion.div>
  );
}

export default function AdminDashboard() {
  return (
    <DemoModeProvider>
      <AdminDashboardContent />
    </DemoModeProvider>
  );
}
