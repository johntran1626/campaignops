import type {
  CampaignRunResponse,
  CampaignSummary,
  EvalRunSummary,
  HealthResponse,
  PromptVersion,
} from "./types";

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

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${path}`, init);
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
  generate: (brief: string, promptVersion: PromptVersion) =>
    request<CampaignRunResponse>("/api/campaigns/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ brief, prompt_version: promptVersion }),
    }),
  listCampaigns: (limit = 20) => request<CampaignSummary[]>(`/api/campaigns?limit=${limit}`),
  getCampaign: (runId: string) => request<CampaignRunResponse>(`/api/campaigns/${runId}`),
  listEvalRuns: () => request<EvalRunSummary[]>("/api/evals/runs"),
  health: () => request<HealthResponse>("/health"),
};
