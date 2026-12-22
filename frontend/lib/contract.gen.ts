/* Generated from contracts/schema.json by scripts/gen-types.mjs. Do not edit. */

/**
 * This interface was referenced by `ContractRoot`'s JSON-Schema
 * via the `definition` "JsonValue".
 */
export type JsonValue = unknown;

export interface ContractRoot {
  BrazeCampaignPayload?: BrazeCampaignPayload;
  CampaignBriefRequest?: CampaignBriefRequest;
  CampaignRunResponse?: CampaignRunResponse;
  CampaignSummary?: CampaignSummary;
  EvalCaseResult?: EvalCaseResult;
  EvalRunSummary?: EvalRunSummary;
  HealthResponse?: HealthResponse;
  JsonValue?: JsonValue;
  ProductRef?: ProductRef;
  QACheck?: QACheck;
  QAEvalResult?: QAEvalResult;
  QAViolation?: QAViolation;
  SegmentFilter?: SegmentFilter;
  ToolTraceItem?: ToolTraceItem;
  Usage?: Usage;
}
/**
 * This interface was referenced by `ContractRoot`'s JSON-Schema
 * via the `definition` "BrazeCampaignPayload".
 */
export interface BrazeCampaignPayload {
  /**
   * Email body (plain text + Liquid tags).
   */
  body_liquid: string;
  campaign_name: string;
  /**
   * Internal note for the marketer as bullet lines starting with '- ', no first person: substitutions, assumptions, open questions.
   */
  notes: string;
  preheader: string;
  products: ProductRef[];
  segment_filters: SegmentFilter[];
  /**
   * Segment id returned by get_segment_rules.
   */
  segment_id: string;
  /**
   * Email subject line; may use Liquid.
   */
  subject: string;
}
/**
 * This interface was referenced by `ContractRoot`'s JSON-Schema
 * via the `definition` "ProductRef".
 */
export interface ProductRef {
  name: string;
  /**
   * Price shown to the customer, in cents.
   */
  price_cents: number;
  /**
   * Sizes the copy highlights; empty if none.
   */
  sizes_featured: string[];
  sku: string;
}
/**
 * This interface was referenced by `ContractRoot`'s JSON-Schema
 * via the `definition` "SegmentFilter".
 */
export interface SegmentFilter {
  /**
   * Braze custom attribute, e.g. 'favorite_brand'.
   */
  attribute: string;
  operator: "equals" | "not_equals" | "greater_than" | "less_than" | "includes" | "within_last_days";
  value: string;
}
/**
 * This interface was referenced by `ContractRoot`'s JSON-Schema
 * via the `definition` "CampaignBriefRequest".
 */
export interface CampaignBriefRequest {
  /**
   * The marketer's raw brief.
   */
  brief: string;
  prompt_version?: "v1.0" | "v1.1" | "v1.2";
}
/**
 * This interface was referenced by `ContractRoot`'s JSON-Schema
 * via the `definition` "CampaignRunResponse".
 */
export interface CampaignRunResponse {
  brief: string;
  created_at: string;
  error?: string | null;
  latency_ms: number;
  model: string;
  /**
   * Null when the agent failed to produce a valid payload.
   */
  payload: BrazeCampaignPayload | null;
  prompt_version: "v1.0" | "v1.1" | "v1.2";
  qa: QAEvalResult;
  run_id: string;
  trace: ToolTraceItem[];
  usage: Usage;
}
/**
 * This interface was referenced by `ContractRoot`'s JSON-Schema
 * via the `definition` "QAEvalResult".
 */
export interface QAEvalResult {
  /**
   * 0-1 from the LLM judge; null when the judge was skipped.
   */
  brand_voice_score?: number | null;
  checks: QACheck[];
  status: "approved" | "quarantined";
  violations: QAViolation[];
}
/**
 * This interface was referenced by `ContractRoot`'s JSON-Schema
 * via the `definition` "QACheck".
 */
export interface QACheck {
  name: string;
  passed: boolean;
  skipped?: boolean;
  source: "deterministic" | "llm_judge";
}
/**
 * This interface was referenced by `ContractRoot`'s JSON-Schema
 * via the `definition` "QAViolation".
 */
export interface QAViolation {
  code:
    | "SKU_NOT_FOUND"
    | "PRICE_MISMATCH"
    | "OUT_OF_STOCK"
    | "REGION_BLOCKED"
    | "SEGMENT_NOT_FOUND"
    | "LIQUID_SYNTAX"
    | "UNGROUNDED_CLAIM"
    | "OFF_BRAND_VOICE";
  detail: string;
  severity: "block" | "warn";
  source: "deterministic" | "llm_judge";
}
/**
 * This interface was referenced by `ContractRoot`'s JSON-Schema
 * via the `definition` "ToolTraceItem".
 */
export interface ToolTraceItem {
  args: {
    [k: string]: JsonValue;
  };
  is_error?: boolean;
  latency_ms: number;
  result: JsonValue;
  step: number;
  tool: "search_catalog" | "check_inventory" | "get_segment_rules";
}
/**
 * This interface was referenced by `ContractRoot`'s JSON-Schema
 * via the `definition` "Usage".
 */
export interface Usage {
  cache_read_input_tokens?: number;
  input_tokens?: number;
  output_tokens?: number;
}
/**
 * This interface was referenced by `ContractRoot`'s JSON-Schema
 * via the `definition` "CampaignSummary".
 */
export interface CampaignSummary {
  created_at: string;
  latency_ms: number;
  prompt_version: "v1.0" | "v1.1" | "v1.2";
  run_id: string;
  status: "approved" | "quarantined";
  subject: string | null;
  violation_codes: (
    | "SKU_NOT_FOUND"
    | "PRICE_MISMATCH"
    | "OUT_OF_STOCK"
    | "REGION_BLOCKED"
    | "SEGMENT_NOT_FOUND"
    | "LIQUID_SYNTAX"
    | "UNGROUNDED_CLAIM"
    | "OFF_BRAND_VOICE"
  )[];
}
/**
 * This interface was referenced by `ContractRoot`'s JSON-Schema
 * via the `definition` "EvalCaseResult".
 */
export interface EvalCaseResult {
  actual_status: "approved" | "quarantined";
  case_id: string;
  category: string;
  expected_status: "approved" | "quarantined";
  /**
   * Nothing made up: no SKU, price or claim violations.
   */
  grounded: boolean;
  latency_ms: number;
  passed: boolean;
  violation_codes: (
    | "SKU_NOT_FOUND"
    | "PRICE_MISMATCH"
    | "OUT_OF_STOCK"
    | "REGION_BLOCKED"
    | "SEGMENT_NOT_FOUND"
    | "LIQUID_SYNTAX"
    | "UNGROUNDED_CLAIM"
    | "OFF_BRAND_VOICE"
  )[];
}
/**
 * This interface was referenced by `ContractRoot`'s JSON-Schema
 * via the `definition` "EvalRunSummary".
 */
export interface EvalRunSummary {
  /**
   * passed / total
   */
  accuracy: number;
  avg_latency_ms: number;
  cases: EvalCaseResult[];
  cost_usd: number;
  created_at: string;
  grounding_rate: number;
  model: string;
  p95_latency_ms: number;
  passed: number;
  prompt_version: "v1.0" | "v1.1" | "v1.2";
  run_id: string;
  total: number;
}
/**
 * This interface was referenced by `ContractRoot`'s JSON-Schema
 * via the `definition` "HealthResponse".
 */
export interface HealthResponse {
  catalog_source: "postgres" | "fixture";
  model: string;
  status: "ok";
  store: "postgres" | "memory";
}
