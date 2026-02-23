import { useState } from "react";
import { motion } from "framer-motion";
import { api } from "../api/client";

export default function UploadSection() {
  const [uploaded, setUploaded] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const isPdf = file.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      setError("Only PDF is supported for documents");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const res = await api.documentsUpload(file);
      setUploaded(res.filename);
      await api.metricsEvent("upload_doc");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay: 0.05 }}
      className="rounded-lg border border-stone-200 bg-white p-6 hover:shadow-md transition-shadow"
    >
      <h2 className="text-base font-medium text-stone-800 mb-4">Upload document</h2>
      <div className="space-y-2">
        <input
          type="file"
          accept=".pdf"
          onChange={handleUpload}
          disabled={loading}
          className="block w-full text-sm text-stone-600 file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:bg-stone-200 file:text-stone-800"
        />
        {uploaded && <p className="text-sm text-stone-600">Uploaded: {uploaded}</p>}
        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>
    </motion.section>
  );
}
