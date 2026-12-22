export function formatPercent(ratio: number): string {
  return `${(ratio * 100).toFixed(1)}%`;
}

export function formatSeconds(ms: number): string {
  return `${(ms / 1000).toFixed(1)}s`;
}

export function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatCompact(value: unknown, max = 40): string {
  const text = typeof value === "string" ? JSON.stringify(value) : (JSON.stringify(value) ?? "");
  return text.length > max ? `${text.slice(0, max - 1)}...` : text;
}

export function formatArgs(args: Record<string, unknown>): string {
  return Object.entries(args)
    .map(([k, v]) => `${k}=${formatCompact(v)}`)
    .join(", ");
}

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : "Something went wrong.";
}

/** USD per million tokens (input, output); keep in step with PRICES in evals/run_agent_evals.py. */
const PRICES: Record<string, readonly [number, number]> = {
  "claude-opus-5-5": [4.0, 20.0],
  "claude-sonnet-5-5": [2.0, 10.0],
  "claude-haiku-5-5": [0.1, 0.5],
};

/** Same estimate as the eval runner: cache reads bill at 10% of input. */
export function estimateCostUsd(
  model: string,
  usage: { input_tokens?: number; output_tokens?: number; cache_read_input_tokens?: number },
): number | null {
  const rates = PRICES[model];
  if (!rates) return null;
  const tokensIn = (usage.input_tokens ?? 0) + 0.1 * (usage.cache_read_input_tokens ?? 0);
  return (tokensIn * rates[0] + (usage.output_tokens ?? 0) * rates[1]) / 1_000_000;
}

export function formatUsd(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}
