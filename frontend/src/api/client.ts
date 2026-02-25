import type { Role } from "../types/auth";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

export interface Profile {
  full_name: string;
  id_number: string;
  farm_name: string;
  address: string;
  parcel_id: string;
  phone: string;
}

interface RequestOptions {
  method?: string;
  headers?: Record<string, string>;
  body?: unknown;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, method, headers } = options;
  const url = `${API_BASE}${path}`;
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...headers,
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
  } catch (err) {
    const msg =
      err instanceof TypeError && (err as Error).message?.toLowerCase().includes("fetch")
        ? `Cannot reach the server at ${API_BASE}. Is the backend running? (e.g. uvicorn app.main:app --reload)`
        : err instanceof Error
          ? err.message
          : "Network error";
    throw new Error(msg);
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error((err as { detail?: string }).detail || res.statusText);
  }
  if (res.headers.get("content-type")?.includes("application/json")) {
    return res.json();
  }
  return res.text() as unknown as T;
}

export const api = {
  health: () => request<{ status: string }>("/health"),

  login: (username: string, password: string) =>
    request<{ ok: boolean; role?: string; username?: string; error?: string }>("/auth/login", {
      method: "POST",
      body: { username, password },
    }),

  profileGet: () => request<Profile>("/profile"),
  profileUpdate: (data: Partial<Profile>) =>
    request<Profile>("/profile", { method: "PUT", body: data }),

  docsUpload: async (file: File) => {
    const form = new FormData();
    form.append("file", file);
    const res = await fetch(`${API_BASE}/docs/upload`, { method: "POST", body: form });
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).detail || "Upload failed");
    return res.json() as Promise<{ doc_id: string; filename: string }>;
  },
  docsAutofill: (doc_id: string) =>
    request<{ output_id: string; download_url: string }>("/docs/autofill", {
      method: "POST",
      body: { doc_id },
    }),
  docsDownloadUrl: (output_id: string) => `${API_BASE}/docs/download/${output_id}`,

  metricsEvent: (
    type:
      | "page_view"
      | "login"
      | "logout"
      | "upload_doc"
      | "run_analysis"
      | "chat_message"
      | "doc_autofill",
    role?: Role | null,
    user?: string | null,
    metadata?: Record<string, unknown>
  ) =>
    request<{ ok: boolean }>("/metrics/event", {
      method: "POST",
      body: { type, role: role ?? null, user: user ?? null, metadata },
    }),

  metricsSummary: () =>
    request<{
      by_type: {
        page_view: number;
        login: number;
        logout: number;
        upload_doc: number;
        run_analysis: number;
        chat_message: number;
        doc_autofill: number;
      };
      last_7_days: {
        date: string;
        total: number;
        page_view: number;
        login: number;
        logout: number;
        upload_doc: number;
        run_analysis: number;
        chat_message: number;
        doc_autofill: number;
      }[];
    }>("/metrics/summary"),

  documentsUpload: async (file: File) => {
    const form = new FormData();
    form.append("file", file);
    const res = await fetch(`${API_BASE}/documents/upload`, { method: "POST", body: form });
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).detail || "Upload failed");
    return res.json() as Promise<{ id: string; filename: string }>;
  },

  documentsAutofill: (template_id: string, farmer_id: string) =>
    request<{ id: string; filename: string }>("/documents/autofill", {
      method: "POST",
      body: { template_id, farmer_id },
    }),

  documentsDownloadUrl: (id: string) => `${API_BASE}/documents/download/${id}`,

  droneAnalyze: async (imageT1: File, imageT2: File) => {
    const form = new FormData();
    form.append("image_t1", imageT1);
    form.append("image_t2", imageT2);
    const res = await fetch(`${API_BASE}/drone/match`, { method: "POST", body: form });
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).detail || "Analysis failed");
    const data = (await res.json()) as {
      result_id: string;
      matches_count: number;
      download_url: string;
      discrepancy_url?: string | null;
      overlay_1_url?: string;
      overlay_2_url?: string;
      road_mask_1_url?: string;
      road_mask_2_url?: string;
      keypoints_1_url?: string;
      keypoints_2_url?: string;
    };
    const fullUrl = (u: string | undefined) => (u ? `${API_BASE}${u}` : null);
    return {
      ...data,
      discrepancy_url: data.discrepancy_url ? `${API_BASE}${data.discrepancy_url}` : null,
      overlay_1_url: fullUrl(data.overlay_1_url) ?? null,
      overlay_2_url: fullUrl(data.overlay_2_url) ?? null,
      road_mask_1_url: fullUrl(data.road_mask_1_url) ?? null,
      road_mask_2_url: fullUrl(data.road_mask_2_url) ?? null,
      keypoints_1_url: fullUrl(data.keypoints_1_url) ?? null,
      keypoints_2_url: fullUrl(data.keypoints_2_url) ?? null,
    };
  },

  droneResultUrl: (resultId: string) => `${API_BASE}/drone/result/${resultId}`,

  demoSampleImageUrl: (id: 1 | 2) => `${API_BASE}/demo/sample-image/${id}`,
  demoMetrics: () =>
    request<{
      by_type: Record<string, number>;
      last_7_days: Array<{
        date: string;
        total: number;
        page_view: number;
        login: number;
        logout: number;
        upload_doc: number;
        run_analysis: number;
        chat_message: number;
        doc_autofill: number;
      }>;
    }>("/demo/metrics"),
  demoTemplateUrl: () => `${API_BASE}/demo/template`,

  adminSummary: () =>
    request<{
      total_incidents: number;
      high_risk_count: number;
      by_type: Record<string, number>;
      by_region: Record<string, number>;
      last_7_days_daily: { date: string; count: number }[];
      alerts: { region: string; problem_type: string; count: number; window_days: number; message: string }[];
    }>("/admin/summary"),

  incidentsAdmin: (params?: {
    region?: string;
    problem_type?: string;
    severity?: string;
    status?: string;
    last_days?: number;
    limit?: number;
  }) => {
    const q = new URLSearchParams();
    if (params?.region) q.set("region", params.region);
    if (params?.problem_type) q.set("problem_type", params.problem_type);
    if (params?.severity) q.set("severity", params.severity);
    if (params?.status) q.set("status", params.status);
    if (params?.last_days) q.set("last_days", String(params.last_days));
    if (params?.limit) q.set("limit", String(params.limit));
    const qs = q.toString();
    return request<
      Array<{
        id: string;
        farmer_id: string;
        region: string;
        lat: number | null;
        lon: number | null;
        message: string;
        problem_type: string;
        severity: string;
        status: string;
        summary: string;
        recommended_actions: string;
        created_at: string;
      }>
    >(`/incidents/admin${qs ? `?${qs}` : ""}`);
  },

  incidentReport: (params: {
    farmer_id: string;
    region: string;
    message: string;
    lat?: number | null;
    lon?: number | null;
  }) =>
    request<{ incident: Record<string, unknown>; reply_text: string }>("/incidents/report", {
      method: "POST",
      body: {
        farmer_id: params.farmer_id,
        region: params.region,
        message: params.message,
        ...(params.lat != null && { lat: params.lat }),
        ...(params.lon != null && { lon: params.lon }),
      },
    }),

  chat: (params: {
    role: string;
    user: string;
    messages: { role: "user" | "assistant"; content: string }[];
    context?: string | null;
  }) =>
    request<{ reply: string; error?: string; diagnostics?: string }>("/chat", {
      method: "POST",
      body: {
        role: params.role,
        user: params.user,
        messages: params.messages,
        ...(params.context != null && params.context !== "" && { context: params.context }),
      },
    }),
};

export function trackMetric(
  type:
    | "page_view"
    | "login"
    | "logout"
    | "upload_doc"
    | "run_analysis"
    | "chat_message"
    | "doc_autofill",
  role?: Role | null,
  user?: string | null,
  metadata?: Record<string, unknown>
) {
  api.metricsEvent(type, role, user, metadata).catch(() => {
    // Intentionally ignore errors to avoid affecting UX
  });
}
