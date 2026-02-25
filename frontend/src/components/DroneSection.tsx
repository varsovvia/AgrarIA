import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import { api, trackMetric } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useDemoMode } from "../context/DemoModeContext";

type StepStatus = "pending" | "active" | "done" | "error";

const STEPS = [
  { id: 1, label: "Images selected" },
  { id: 2, label: "Road segmentation & keypoint detection" },
  { id: 3, label: "Matching & homography" },
  { id: 4, label: "Visualizations ready" },
] as const;

export default function DroneSection() {
  const { user } = useAuth();
  const { demoMode } = useDemoMode();
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [imageT1, setImageT1] = useState<File | null>(null);
  const [imageT2, setImageT2] = useState<File | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [discrepancyUrl, setDiscrepancyUrl] = useState<string | null>(null);
  const [matchesCount, setMatchesCount] = useState<number | null>(null);
  const [overlay1Url, setOverlay1Url] = useState<string | null>(null);
  const [overlay2Url, setOverlay2Url] = useState<string | null>(null);
  const [roadMask1Url, setRoadMask1Url] = useState<string | null>(null);
  const [roadMask2Url, setRoadMask2Url] = useState<string | null>(null);
  const [keypoints1Url, setKeypoints1Url] = useState<string | null>(null);
  const [keypoints2Url, setKeypoints2Url] = useState<string | null>(null);
  const [previewT1, setPreviewT1] = useState<string | null>(null);
  const [previewT2, setPreviewT2] = useState<string | null>(null);
  const [sliderPos, setSliderPos] = useState(50);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [stepStatus, setStepStatus] = useState<StepStatus[]>(["pending", "pending", "pending", "pending"]);
  const t1Ref = useRef<HTMLInputElement>(null);
  const t2Ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (imageT1 && imageT2)
      setStepStatus((prev) => (prev[0] === "done" ? prev : ["done", "pending", "pending", "pending"]));
  }, [imageT1, imageT2]);

  function handleFile1(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (f) {
      setImageT1(f);
      setPreviewT1(URL.createObjectURL(f));
      setError("");
      setResultUrl(null);
      setDiscrepancyUrl(null);
      setMatchesCount(null);
      setOverlay1Url(null);
      setOverlay2Url(null);
      setRoadMask1Url(null);
      setRoadMask2Url(null);
      setKeypoints1Url(null);
      setKeypoints2Url(null);
      setStepStatus(["pending", "pending", "pending", "pending"]);
    }
  }
  function handleFile2(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (f) {
      setImageT2(f);
      setPreviewT2(URL.createObjectURL(f));
      setError("");
      setResultUrl(null);
      setDiscrepancyUrl(null);
      setMatchesCount(null);
      setOverlay1Url(null);
      setOverlay2Url(null);
      setRoadMask1Url(null);
      setRoadMask2Url(null);
      setKeypoints1Url(null);
      setKeypoints2Url(null);
      setStepStatus(["pending", "pending", "pending", "pending"]);
    }
  }

  async function handleLoadDemoImages() {
    setLoadingDemo(true);
    setError("");
    try {
      const [r1, r2] = await Promise.all([
        fetch(api.demoSampleImageUrl(1)),
        fetch(api.demoSampleImageUrl(2)),
      ]);
      if (!r1.ok || !r2.ok) throw new Error("Demo images not found. Run: python backend/scripts/create_demo_assets.py");
      const b1 = await r1.blob();
      const b2 = await r2.blob();
      const f1 = new File([b1], "sample_t1.jpg", { type: "image/jpeg" });
      const f2 = new File([b2], "sample_t2.jpg", { type: "image/jpeg" });
      setImageT1(f1);
      setImageT2(f2);
      setPreviewT1(URL.createObjectURL(f1));
      setPreviewT2(URL.createObjectURL(f2));
      setResultUrl(null);
      setDiscrepancyUrl(null);
      setMatchesCount(null);
      setOverlay1Url(null);
      setOverlay2Url(null);
      setRoadMask1Url(null);
      setRoadMask2Url(null);
      setKeypoints1Url(null);
      setKeypoints2Url(null);
      setStepStatus(["done", "pending", "pending", "pending"]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load demo images");
    } finally {
      setLoadingDemo(false);
    }
  }

  async function handleAnalyze() {
    if (!imageT1 || !imageT2) {
      setError("Select both images");
      return;
    }
    setError("");
    setLoading(true);
    setResultUrl(null);
    setDiscrepancyUrl(null);
    setMatchesCount(null);
    setOverlay1Url(null);
    setOverlay2Url(null);
    setRoadMask1Url(null);
    setRoadMask2Url(null);
    setKeypoints1Url(null);
    setKeypoints2Url(null);
    setStepStatus(["done", "active", "pending", "pending"]);
    try {
      const res = await api.droneAnalyze(imageT1, imageT2);
      setResultUrl(api.droneResultUrl(res.result_id));
      setMatchesCount(res.matches_count);
      setDiscrepancyUrl(res.discrepancy_url ?? null);
      setOverlay1Url(res.overlay_1_url ?? null);
      setOverlay2Url(res.overlay_2_url ?? null);
      setRoadMask1Url(res.road_mask_1_url ?? null);
      setRoadMask2Url(res.road_mask_2_url ?? null);
      setKeypoints1Url(res.keypoints_1_url ?? null);
      setKeypoints2Url(res.keypoints_2_url ?? null);
      setStepStatus(["done", "done", "done", "done"]);
      if (user) {
        trackMetric("run_analysis", user.role, user.username, {
          result_id: res.result_id,
          matches_count: res.matches_count,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Analysis failed");
      setStepStatus((prev) => {
        const next = [...prev];
        const idx = next.findIndex((s) => s === "active");
        if (idx >= 0) next[idx] = "error";
        return next;
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, delay: 0.1 }}
      className="rounded-2xl bg-[var(--bg-surface)] backdrop-blur-sm border border-[var(--border-subtle)] shadow-sm p-6 hover:shadow-md hover:-translate-y-0.5 transition-all duration-150"
    >
      <h2 className="text-base font-medium text-[var(--text-primary)] mb-4">Drone image analysis</h2>
      <div className="space-y-4">
        <div className="rounded border border-[var(--border-subtle)] bg-white/5 px-3 py-2">
          <p className="text-xs font-medium text-[var(--text-muted)] mb-2">Process</p>
          <ul className="space-y-1">
            {STEPS.map((step, idx) => (
              <li key={step.id} className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
                <span className="flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-xs">
                  {stepStatus[idx] === "done" && (
                    <span className="text-emerald-400" aria-hidden>✓</span>
                  )}
                  {stepStatus[idx] === "active" && (
                    <span className="inline-block w-3 h-3 border-2 border-[var(--text-muted)] border-t-transparent rounded-full animate-spin" />
                  )}
                  {stepStatus[idx] === "error" && (
                    <span className="text-red-400" aria-hidden>!</span>
                  )}
                  {stepStatus[idx] === "pending" && (
                    <span className="text-[var(--text-muted)]" aria-hidden>◦</span>
                  )}
                </span>
                <span className={stepStatus[idx] === "error" ? "text-red-300" : ""}>
                  {step.id}. {step.label}
                </span>
              </li>
            ))}
          </ul>
        </div>
        {demoMode && (
          <div>
            <button
              type="button"
              onClick={handleLoadDemoImages}
              disabled={loadingDemo}
              className="rounded border border-[var(--border-subtle)] bg-white/5 px-3 py-1.5 text-sm text-[var(--text-secondary)] hover:bg-white/10 disabled:opacity-50 transition-colors duration-200"
            >
              {loadingDemo ? "Loading…" : "Load demo images"}
            </button>
          </div>
        )}
        <div className="flex flex-wrap gap-6">
          <div>
            <label className="block text-sm text-[var(--text-muted)] mb-1">Image T1</label>
            <input
              ref={t1Ref}
              type="file"
              accept="image/*"
              onChange={handleFile1}
              className="block text-sm text-[var(--text-secondary)] file:mr-2 file:py-1 file:px-3 file:rounded file:border-0 file:bg-white/10 file:text-[var(--text-primary)]"
            />
          </div>
          <div>
            <label className="block text-sm text-[var(--text-muted)] mb-1">Image T2</label>
            <input
              ref={t2Ref}
              type="file"
              accept="image/*"
              onChange={handleFile2}
              className="block text-sm text-[var(--text-secondary)] file:mr-2 file:py-1 file:px-3 file:rounded file:border-0 file:bg-white/10 file:text-[var(--text-primary)]"
            />
          </div>
          <button
            type="button"
            onClick={handleAnalyze}
            disabled={loading || !imageT1 || !imageT2}
            className="self-end rounded bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-white px-4 py-2 text-sm font-medium disabled:opacity-60 transition-colors duration-200"
          >
            {loading ? "Running…" : "Run analysis"}
          </button>
        </div>
        {error && <p className="text-sm text-red-300">{error}</p>}
        {(previewT1 || previewT2) && (
          <div className="border border-[var(--border-subtle)] rounded overflow-hidden max-w-2xl">
            <div className="relative h-64 bg-white/5">
              {previewT1 && (
                <img
                  src={previewT1}
                  alt="T1"
                  className="absolute inset-0 w-full h-full object-contain"
                />
              )}
              {previewT2 && (
                <div
                  className="absolute inset-0 overflow-hidden"
                  style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
                >
                  <img
                    src={previewT2}
                    alt="T2"
                    className="absolute inset-0 w-full h-full object-contain"
                  />
                </div>
              )}
              <input
                type="range"
                min={0}
                max={100}
                value={sliderPos}
                onChange={(e) => setSliderPos(Number(e.target.value))}
                className="absolute bottom-2 left-2 right-2 h-2 accent-[var(--accent-primary)]"
              />
            </div>
            <p className="text-xs text-[var(--text-muted)] px-2 py-1">Before / After slider</p>
          </div>
        )}
        {resultUrl && (
          <>
            <div className="space-y-6 border-t border-[var(--border-subtle)] pt-4">
              <h3 className="text-sm font-medium text-[var(--text-primary)]">Results — step by step</h3>

              <div>
                <p className="text-sm font-medium text-[var(--text-secondary)] mb-1">1. Road segmentation</p>
                {(overlay1Url || overlay2Url) ? (
                  <>
                    <p className="text-xs text-[var(--text-muted)] mb-2">Detected road regions (red overlay) used to focus keypoints.</p>
                    <div className="flex flex-wrap gap-4">
                      {overlay1Url && (
                        <div>
                          <p className="text-xs text-[var(--text-muted)] mb-1">T1</p>
                          <img src={overlay1Url} alt="Road overlay T1" className="max-w-full max-h-64 rounded border border-[var(--border-subtle)] object-contain" />
                        </div>
                      )}
                      {overlay2Url && (
                        <div>
                          <p className="text-xs text-[var(--text-muted)] mb-1">T2</p>
                          <img src={overlay2Url} alt="Road overlay T2" className="max-w-full max-h-64 rounded border border-[var(--border-subtle)] object-contain" />
                        </div>
                      )}
                    </div>
                    {(roadMask1Url || roadMask2Url) && (
                      <div className="mt-2 flex flex-wrap gap-4">
                        {roadMask1Url && <img src={roadMask1Url} alt="Road mask T1" className="max-w-full max-h-48 rounded border border-[var(--border-subtle)] object-contain" />}
                        {roadMask2Url && <img src={roadMask2Url} alt="Road mask T2" className="max-w-full max-h-48 rounded border border-[var(--border-subtle)] object-contain" />}
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-xs text-[var(--text-muted)]">Segmentation skipped (no model or no road detected). Keypoints from full image.</p>
                )}
              </div>

              <div>
                <p className="text-sm font-medium text-[var(--text-secondary)] mb-1">2. Keypoint detection</p>
                <p className="text-xs text-[var(--text-muted)] mb-2">Detected feature points (green circles) per image.</p>
                {(keypoints1Url || keypoints2Url) ? (
                  <div className="flex flex-wrap gap-4">
                    {keypoints1Url && (
                      <div>
                        <p className="text-xs text-[var(--text-muted)] mb-1">T1</p>
                        <img src={keypoints1Url} alt="Keypoints T1" className="max-w-full max-h-64 rounded border border-[var(--border-subtle)] object-contain" />
                      </div>
                    )}
                    {keypoints2Url && (
                      <div>
                        <p className="text-xs text-[var(--text-muted)] mb-1">T2</p>
                        <img src={keypoints2Url} alt="Keypoints T2" className="max-w-full max-h-64 rounded border border-[var(--border-subtle)] object-contain" />
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-[var(--text-muted)]">Keypoint images not available.</p>
                )}
              </div>
            </div>

            <div>
              <p className="text-sm font-medium text-[var(--text-secondary)] mb-1">3. Keypoints &amp; matches</p>
              <img
                src={resultUrl}
                alt="Match result"
                className="max-w-full rounded border border-[var(--border-subtle)]"
              />
              {matchesCount !== null && (
                <p className="text-xs text-[var(--text-muted)] mt-1">Inlier matches: {matchesCount}</p>
              )}
            </div>

            <div>
              <p className="text-sm font-medium text-[var(--text-secondary)] mb-1">
                4. Transformation &amp; discrepancies <span className="text-xs text-[var(--text-muted)] font-normal">(red = highest change)</span>
              </p>
              {discrepancyUrl ? (
                <img
                  src={discrepancyUrl}
                  alt="Discrepancy overlay"
                  className="max-w-full rounded border border-[var(--border-subtle)]"
                />
              ) : (
                <p className="text-sm text-amber-200 border border-amber-900/40 bg-amber-950/30 rounded px-3 py-2">
                  {matchesCount !== null && matchesCount < 10
                    ? `Not available — need at least 10 inlier matches for alignment (you have ${matchesCount}). Try images with more overlapping, distinct features (e.g. roads, structures).`
                    : "Overlay could not be computed robustly from the available matches. This usually happens when matches are nearly collinear or geometrically unstable."}
                </p>
              )}
            </div>
          </>
        )}
      </div>
    </motion.section>
  );
}
