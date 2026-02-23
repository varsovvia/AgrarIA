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
    <div className="rounded-lg border border-stone-200 bg-white p-6 space-y-6 hover:shadow-md transition-shadow">
      <h3 className="text-sm font-medium text-stone-700">Bureaucracy</h3>

      {demoMode && (
        <div className="rounded border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-600">
          <p className="mb-1">Demo: use the sample template to try document autofill.</p>
          <a
            href={api.demoTemplateUrl()}
            download="template.docx"
            className="text-blue-600 hover:underline"
          >
            Download sample template
          </a>
        </div>
      )}

      {toast && (
        <div
          className={`rounded px-3 py-2 text-sm ${
            toast.type === "success" ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800"
          }`}
        >
          {toast.message}
        </div>
      )}

      {/* Profile form */}
      <div className="space-y-3">
        <h4 className="text-xs font-medium text-stone-600">Farmer profile</h4>
        {profileLoading ? (
          <p className="text-sm text-stone-500">Loading profile…</p>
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
                  <label className="block text-xs text-stone-500 mb-1">{label}</label>
                  <input
                    type="text"
                    value={profile[key]}
                    onChange={(e) => setProfile((p) => ({ ...p, [key]: e.target.value }))}
                    className="w-full rounded border border-stone-300 px-2 py-1.5 text-sm"
                  />
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={handleSaveProfile}
              disabled={profileSaving}
              className="rounded bg-stone-700 text-white px-3 py-1.5 text-sm disabled:opacity-50"
            >
              {profileSaving ? "Saving…" : "Save"}
            </button>
          </>
        )}
      </div>

      {/* Upload PDF */}
      <div className="space-y-2">
        <h4 className="text-xs font-medium text-stone-600">Upload PDF</h4>
        <div className="flex flex-wrap items-center gap-2">
          <label className="rounded border border-stone-300 px-3 py-1.5 text-sm cursor-pointer hover:bg-stone-50">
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
            <span className="text-sm text-stone-600">
              {uploadFilename} {docId && `(${docId.slice(0, 8)}…)`}
            </span>
          )}
        </div>
      </div>

      {/* Autofill + Download */}
      <div className="space-y-2">
        <h4 className="text-xs font-medium text-stone-600">Generate filled document</h4>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleAutofill}
            disabled={!docId || autofilling}
            className="rounded bg-stone-700 text-white px-3 py-1.5 text-sm disabled:opacity-50"
          >
            {autofilling ? "Generating…" : "Autofill"}
          </button>
          {downloadUrl && outputId && (
            <a
              href={downloadUrl}
              download
              className="text-sm text-blue-600 hover:underline"
            >
              Download
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
