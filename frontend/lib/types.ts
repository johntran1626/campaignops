import type { CampaignRunResponse } from "./contract.gen";

export type {
  CampaignRunResponse,
  CampaignSummary,
  EvalCaseResult,
  EvalRunSummary,
  HealthResponse,
} from "./contract.gen";

export type PromptVersion = CampaignRunResponse["prompt_version"];

export const PROMPT_VERSIONS: readonly PromptVersion[] = ["v1.0", "v1.1"];
