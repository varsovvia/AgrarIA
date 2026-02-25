import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import ChatSection, { type ChatSectionRef } from "../components/ChatSection";
import RegionSelector from "../components/RegionSelector";
import { useAuth } from "../context/AuthContext";
import { trackMetric } from "../api/client";

export default function FarmerReportPage() {
  const { user } = useAuth();
  const chatRef = useRef<ChatSectionRef>(null);
  const [attachedFilename, setAttachedFilename] = useState<string | null>(null);
  const [region, setRegion] = useState<string>("Unknown");

  useEffect(() => {
    if (user) {
      trackMetric("page_view", user.role, user.username, { page: "farmer" });
    }
  }, [user]);

  const handleQuickAction = (message: string) => {
    chatRef.current?.sendMessage(message);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setAttachedFilename(file ? file.name : null);
  };

  if (!user) return null;

  const chatContext = attachedFilename
    ? `Attached image: ${attachedFilename}`
    : undefined;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="w-full max-w-3xl mx-auto min-w-0 px-6 py-6 space-y-6"
    >
      <h2 className="text-base font-medium text-[var(--text-primary)]">Farmer Portal</h2>

      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
        <RegionSelector
          value={region}
          onChange={setRegion}
          includeAll={false}
          variant="select"
          label="Region"
          className="max-w-[180px]"
        />
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleQuickAction("Help me fill a form")}
            className="rounded border border-[var(--border-subtle)] bg-white/5 px-3 py-1.5 text-sm text-[var(--text-secondary)] hover:bg-white/10 transition-colors duration-200"
          >
            Help me fill a form
          </button>
          <button
            type="button"
            onClick={() => handleQuickAction("Explain my drone results")}
            className="rounded border border-[var(--border-subtle)] bg-white/5 px-3 py-1.5 text-sm text-[var(--text-secondary)] hover:bg-white/10 transition-colors duration-200"
          >
            Explain drone results
          </button>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-sm text-[var(--text-secondary)]">
            Attach image (optional):
            <input
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="ml-2 text-sm text-[var(--text-secondary)] file:bg-white/10 file:text-[var(--text-primary)]"
            />
          </label>
          {attachedFilename && (
            <span className="text-sm text-[var(--text-muted)]">Attached: {attachedFilename}</span>
          )}
        </div>
        <ChatSection
          ref={chatRef}
          role={user.role}
          user={user.username}
          context={chatContext}
          reportMode={true}
          region={region}
        />
      </div>

      <div className="rounded-2xl bg-[var(--bg-surface)] backdrop-blur-sm border border-[var(--border-subtle)] shadow-sm p-4">
        <h3 className="text-sm font-medium text-[var(--text-primary)]">My documents / images</h3>
        <p className="text-sm text-[var(--text-muted)] mt-1">Upload and manage your documents.</p>
      </div>
    </motion.div>
  );
}
