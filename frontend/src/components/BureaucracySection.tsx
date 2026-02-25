import { useState, useEffect } from "react";
import { api, type Profile } from "../api/client";
import { trackMetric } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useDemoMode } from "../context/DemoModeContext";

type Toast = { message: string; type: "success" | "error" };

export default function BureaucracySection() {
  const { user } = useAuth();
  const { demoMode } = useDemoMode();
  const [profile, setProfile] = useState<Profile>({
    full_name: "",
    id_number: "",
    farm_name: "",
    address: "",
    parcel_id: "",
    phone: "",
  });
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileSaving, setProfileSaving] = useState(false);
  const [docId, setDocId] = useState<string | null>(null);
  const [uploadFilename, setUploadFilename] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [outputId, setOutputId] = useState<string | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [autofilling, setAutofilling] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);

  const showToast = (message: string, type: "success" | "error") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    api
      .profileGet()
      .then(setProfile)
      .catch(() => showToast("Could not load profile", "error"))
      .finally(() => setProfileLoading(false));
  }, []);

  const handleSaveProfile = () => {
    setProfileSaving(true);
    api
      .profileUpdate(profile)
      .then((saved) => {
        setProfile(saved);
        showToast("Profile saved", "success");
      })
      .catch((err) => showToast(err instanceof Error ? err.message : "Save failed", "error"))
      .finally(() => setProfileSaving(false));
  };

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    api
      .docsUpload(file)
      .then(({ doc_id, filename }) => {
        setDocId(doc_id);
        setUploadFilename(filename);
        setOutputId(null);
        setDownloadUrl(null);
        showToast(`Uploaded: ${filename}`, "success");
        if (user) trackMetric("upload_doc", user.role, user.username, { filename });
      })
      .catch((err) => showToast(err instanceof Error ? err.message : "Upload failed", "error"))
      .finally(() => {
        setUploading(false);
        e.target.value = "";
      });
  };

  const handleAutofill = () => {
    if (!docId) return;
    setAutofilling(true);
    api
      .docsAutofill(docId)
      .then(({ output_id }) => {
        setOutputId(output_id);
        setDownloadUrl(api.docsDownloadUrl(output_id));
        showToast("Document generated", "success");
        if (user) trackMetric("doc_autofill", user.role, user.username, { output_id });
      })
      .catch((err) => showToast(err instanceof Error ? err.message : "Autofill failed", "error"))
      .finally(() => setAutofilling(false));
  };

  return (
    <div className="rounded-2xl bg-[var(--bg-surface)] backdrop-blur-sm border border-[var(--border-subtle)] shadow-sm p-6 space-y-6 hover:shadow-md hover:-translate-y-0.5 transition-all duration-150">
      <h3 className="text-sm font-medium text-[var(--text-primary)]">Bureaucracy</h3>

      {demoMode && (
        <div className="rounded border border-[var(--border-subtle)] bg-white/5 px-3 py-2 text-sm text-[var(--text-secondary)]">
          <p className="mb-1">Demo: use the sample template to try document autofill.</p>
          <a
            href={api.demoTemplateUrl()}
            download="template.docx"
            className="text-[var(--accent-primary)] hover:text-[var(--accent-primary-hover)] transition-colors"
          >
            Download sample template
          </a>
        </div>
      )}

      {toast && (
        <div
          className={`rounded px-3 py-2 text-sm ${
            toast.type === "success"
              ? "border border-emerald-900/40 bg-emerald-950/30 text-emerald-200"
              : "border border-red-900/40 bg-red-950/30 text-red-200"
          }`}
        >
          {toast.message}
        </div>
      )}

      {/* Profile form */}
      <div className="space-y-3">
        <h4 className="text-xs font-medium text-[var(--text-muted)]">Farmer profile</h4>
        {profileLoading ? (
          <p className="text-sm text-[var(--text-muted)]">Loading profile…</p>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(
                [
                  ["full_name", "Full name"],
                  ["id_number", "ID number"],
                  ["farm_name", "Farm name"],
                  ["address", "Address"],
                  ["parcel_id", "Parcel ID"],
                  ["phone", "Phone"],
                ] as const
              ).map(([key, label]) => (
                <div key={key}>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">{label}</label>
                  <input
                    type="text"
                    value={profile[key]}
                    onChange={(e) => setProfile((p) => ({ ...p, [key]: e.target.value }))}
                    className="w-full rounded border border-[var(--border-subtle)] bg-white/5 px-2 py-1.5 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none transition-colors"
                  />
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={handleSaveProfile}
              disabled={profileSaving}
              className="rounded bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-white px-3 py-1.5 text-sm disabled:opacity-50 transition-colors duration-200"
            >
              {profileSaving ? "Saving…" : "Save"}
            </button>
          </>
        )}
      </div>

      {/* Upload PDF */}
      <div className="space-y-2">
        <h4 className="text-xs font-medium text-[var(--text-muted)]">Upload PDF</h4>
        <div className="flex flex-wrap items-center gap-2">
          <label className="rounded border border-[var(--border-subtle)] bg-white/5 px-3 py-1.5 text-sm text-[var(--text-secondary)] cursor-pointer hover:bg-white/10 transition-colors">
            <input
              type="file"
              accept=".pdf,application/pdf"
              onChange={handleUpload}
              disabled={uploading}
              className="hidden"
            />
            {uploading ? "Uploading…" : "Choose PDF"}
          </label>
          {uploadFilename && (
            <span className="text-sm text-[var(--text-secondary)]">
              {uploadFilename} {docId && `(${docId.slice(0, 8)}…)`}
            </span>
          )}
        </div>
      </div>

      {/* Autofill + Download */}
      <div className="space-y-2">
        <h4 className="text-xs font-medium text-[var(--text-muted)]">Generate filled document</h4>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleAutofill}
            disabled={!docId || autofilling}
            className="rounded bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-white px-3 py-1.5 text-sm disabled:opacity-50 transition-colors duration-200"
          >
            {autofilling ? "Generating…" : "Autofill"}
          </button>
          {downloadUrl && outputId && (
            <a
              href={downloadUrl}
              download
              className="text-sm text-[var(--accent-primary)] hover:text-[var(--accent-primary-hover)] transition-colors"
            >
              Download
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
