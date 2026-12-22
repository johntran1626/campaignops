import type { ToolTraceItem } from "./contract.gen";

export interface StepSummary {
  text: string;
  failed: boolean;
}

type JsonObject = Record<string, unknown>;

function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function str(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function objects(value: unknown): JsonObject[] {
  return Array.isArray(value) ? value.filter(isObject) : [];
}

/** One plain line per tool call; `failed` marks a result that should block the product or segment. */
export function summarizeStep(item: ToolTraceItem): StepSummary {
  const result = item.result;
  if (item.is_error) {
    return { text: str(result) ?? "The tool returned an error.", failed: true };
  }
  if (!isObject(result)) return { text: "No result.", failed: false };
  switch (item.tool) {
    case "search_catalog":
      return summarizeSearch(result);
    case "check_inventory":
      return summarizeInventory(result, str(item.args.region));
    case "get_segment_rules":
      return summarizeSegment(result);
  }
}

function summarizeSearch(result: JsonObject): StepSummary {
  const names = objects(result.results)
    .map((r) => str(r.name))
    .filter((n): n is string => n !== null);
  if (names.length === 0) return { text: "No matches.", failed: false };
  const shown = names.slice(0, 2).join(", ");
  const more = names.length > 2 ? `, ${names.length - 2} more` : "";
  return { text: `${names.length} found: ${shown}${more}`, failed: false };
}

function summarizeInventory(result: JsonObject, region: string | null): StepSummary {
  const problems: string[] = [];
  const fine: string[] = [];
  for (const item of objects(result.items)) {
    const label = str(item.name) ?? str(item.sku) ?? "Unknown SKU";
    if (item.found === false) problems.push(`${str(item.sku) ?? label} not in catalog`);
    else if (item.total_units === 0) problems.push(`${label} sold out`);
    else if (item.ships_to_region === false) problems.push(`${label} doesn't ship to ${region}`);
    else if (typeof item.total_units === "number")
      fine.push(`${label}, ${item.total_units} in stock`);
  }
  const parts = [...problems, ...fine];
  if (parts.length === 0) return { text: "No items checked.", failed: false };
  return { text: parts.join("; "), failed: problems.length > 0 };
}

function summarizeSegment(result: JsonObject): StepSummary {
  if (Array.isArray(result.segments)) {
    return { text: `${result.segments.length} segments listed`, failed: false };
  }
  if (result.found === false) {
    return { text: `Segment ${str(result.segment_id) ?? ""} not found`, failed: true };
  }
  const name = str(result.name) ?? str(result.id) ?? "Segment";
  const region = str(result.region);
  return { text: region ? `${name}, ships to ${region}` : name, failed: false };
}
