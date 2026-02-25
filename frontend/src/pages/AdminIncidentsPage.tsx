import { motion } from "framer-motion";
import IncidentsTable from "../components/IncidentsTable";

export default function AdminIncidentsPage() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="w-full min-w-0 px-6 py-6 space-y-6"
    >
      <h2 className="text-base font-medium text-[var(--text-primary)]">Incidents</h2>
      <IncidentsTable />
    </motion.div>
  );
}
