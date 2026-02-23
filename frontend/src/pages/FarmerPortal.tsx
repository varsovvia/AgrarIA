import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import AppHeader from "../components/AppHeader";
import ChatSection, { type ChatSectionRef } from "../components/ChatSection";
import { useAuth } from "../context/AuthContext";
import { trackMetric } from "../api/client";

export default function FarmerPortal() {
  const { user } = useAuth();
  const chatRef = useRef<ChatSectionRef>(null);
  const [attachedFilename, setAttachedFilename] = useState<string | null>(null);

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
      transition={{ duration: 0.25 }}
      className="min-h-screen bg-stone-50"
    >
      <AppHeader />
      <main className="max-w-3xl mx-auto px-6 py-8 space-y-6">
        <h2 className="text-base font-medium text-stone-800">Farmer Portal</h2>

        <div className="rounded-lg border border-stone-200 bg-white p-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleQuickAction("Help me fill a form")}
              className="rounded border border-stone-300 bg-stone-50 px-3 py-1.5 text-sm text-stone-700 hover:bg-stone-100"
            >
              Help me fill a form
            </button>
            <button
              type="button"
              onClick={() => handleQuickAction("Explain my drone results")}
              className="rounded border border-stone-300 bg-stone-50 px-3 py-1.5 text-sm text-stone-700 hover:bg-stone-100"
            >
              Explain drone results
            </button>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-sm text-stone-600">
              Attach image (optional):
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="ml-2 text-sm"
              />
            </label>
            {attachedFilename && (
              <span className="text-sm text-stone-500">Attached: {attachedFilename}</span>
            )}
          </div>
          <ChatSection
            ref={chatRef}
            role={user.role}
            user={user.username}
            context={chatContext}
          />
        </div>

        <div className="rounded-lg border border-stone-200 bg-white p-4">
          <h3 className="text-sm font-medium text-stone-700">My documents / images</h3>
          <p className="text-sm text-stone-500 mt-1">Upload and manage your documents.</p>
        </div>
      </main>
    </motion.div>
  );
}
