import { markApiReached } from "./api-reached";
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
const WAKE_RETRY_MS = 3_000;
const ATTEMPT_TIMEOUT_MS = 20_000;

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Read-only GETs retry until the API answers or the caller aborts. Each attempt has its own time
 * limit (body included), so one stalled connection can't block the rest.
 * POSTs (paid agent runs) never retry.
 */
async function fetchUntilAwake(url: string, signal?: AbortSignal): Promise<Response> {
  for (;;) {
    signal?.throwIfAborted();
    const limit = AbortSignal.timeout(ATTEMPT_TIMEOUT_MS);
    try {
      const res = await fetch(url, { signal: signal ? AbortSignal.any([signal, limit]) : limit });
      if (!WAKING_STATUSES.has(res.status)) return new Response(await res.blob(), res);
    } catch {
      // Not reachable yet, or this attempt timed out: try again below.
    }
    await pause(WAKE_RETRY_MS);
  }
}

async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
  return readJson<T>(await fetchUntilAwake(`${BASE_URL}${path}`, signal));
}

async function post<T>(path: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError(`Cannot reach the API at ${BASE_URL}. Is the backend running?`, 0);
  }
  return readJson<T>(res);
}

async function readJson<T>(res: Response): Promise<T> {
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
  markApiReached();
  return (await res.json()) as T;
}

export const api = {
  generate: (brief: string) => post<CampaignRunResponse>("/api/campaigns/generate", { brief }),
  listCampaigns: (limit: number, signal: AbortSignal) =>
    get<CampaignSummary[]>(`/api/campaigns?limit=${limit}`, signal),
  getCampaign: (runId: string) => get<CampaignRunResponse>(`/api/campaigns/${runId}`),
  listEvalRuns: (signal: AbortSignal) => get<EvalRunSummary[]>("/api/evals/runs", signal),
  health: (signal: AbortSignal) => get<HealthResponse>("/health", signal),
};
