import { useState } from "react";
import { motion } from "framer-motion";
import { api } from "../api/client";

export default function DocumentSection() {
  const [uploadId, setUploadId] = useState<string | null>(null);
  const [filledId, setFilledId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [filling, setFilling] = useState(false);
  const [error, setError] = useState("");

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !file.name.toLowerCase().endsWith(".pdf")) {
      setError("Please select a PDF file");
      return;
    }
    setError("");
    setUploading(true);
    try {
      const res = await api.documentsUpload(file);
      setUploadId(res.id);
      await api.metricsEvent("upload_doc");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function handleAutofill() {
    setError("");
    setFilling(true);
    try {
      const res = await api.documentsAutofill("default", "f1");
      setFilledId(res.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Autofill failed");
    } finally {
      setFilling(false);
    }
  }

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay: 0.05 }}
      className="rounded-lg border border-stone-200 bg-white p-6"
    >
      <h2 className="text-base font-medium text-stone-800 mb-4">Document automation</h2>
      <div className="space-y-4">
        <div>
          <label className="block text-sm text-stone-600 mb-1">Upload PDF</label>
          <input
            type="file"
            accept=".pdf"
            onChange={handleUpload}
            disabled={uploading}
            className="block w-full text-sm text-stone-600 file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:bg-stone-200 file:text-stone-800"
          />
          {uploadId && <p className="text-xs text-stone-500 mt-1">Uploaded (ID: {uploadId.slice(0, 8)}…)</p>}
        </div>
        <div>
          <button
            type="button"
            onClick={handleAutofill}
            disabled={filling}
            className="rounded bg-stone-800 text-white px-4 py-2 text-sm font-medium disabled:opacity-60"
          >
            {filling ? "Generating…" : "Autofill template (farmer f1)"}
          </button>
          {filledId && (
            <a
              href={api.documentsDownloadUrl(filledId)}
              download
              className="ml-3 text-sm text-stone-600 hover:text-stone-800 underline"
            >
              Download filled document
            </a>
          )}
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>
    </motion.section>
  );
}
