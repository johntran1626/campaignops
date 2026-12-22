import type { CampaignRunResponse, CampaignSummary, EvalRunSummary, HealthResponse } from "./types";

const BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

class ApiError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

function detailToText(detail: unknown): string {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((d) => (d && typeof d === "object" && "msg" in d ? String(d.msg) : JSON.stringify(d)))
      .join("; ");
  }
  return detail === undefined ? "" : JSON.stringify(detail);
}

/** Free Render sleeps when idle; while it wakes, requests fail to connect or get 502/503/504. */
const WAKING_STATUSES = new Set([502, 503, 504]);
const WAKE_TIMEOUT_MS = 90_000;
const WAKE_RETRY_MS = 3_000;

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Read-only GETs retry until the API is awake. POSTs (paid agent runs) never retry. */
async function fetchUntilAwake(url: string): Promise<Response> {
  const deadline = Date.now() + WAKE_TIMEOUT_MS;
  for (;;) {
    try {
      const res = await fetch(url);
      if (!WAKING_STATUSES.has(res.status) || Date.now() >= deadline) return res;
    } catch (err) {
      if (Date.now() >= deadline) throw err;
    }
    await pause(WAKE_RETRY_MS);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const url = `${BASE_URL}${path}`;
  let res: Response;
  try {
    res = init ? await fetch(url, init) : await fetchUntilAwake(url);
  } catch {
    throw new ApiError(`Cannot reach the API at ${BASE_URL}. Is the backend running?`, 0);
  }
  if (!res.ok) {
    let message = `Request failed with status ${res.status}`;
    try {
      const body: unknown = await res.json();
      if (body && typeof body === "object" && "detail" in body) {
        message = detailToText(body.detail) || message;
      }
    } catch {
      // Non-JSON error body: keep the status message.
    }
    throw new ApiError(message, res.status);
  }
  return (await res.json()) as T;
}

export const api = {
  generate: (brief: string) =>
    request<CampaignRunResponse>("/api/campaigns/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ brief }),
    }),
  listCampaigns: (limit = 20) => request<CampaignSummary[]>(`/api/campaigns?limit=${limit}`),
  getCampaign: (runId: string) => request<CampaignRunResponse>(`/api/campaigns/${runId}`),
  listEvalRuns: () => request<EvalRunSummary[]>("/api/evals/runs"),
  health: () => request<HealthResponse>("/health"),
};
