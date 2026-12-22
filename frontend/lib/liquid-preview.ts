/**
 * Renders the agent's Liquid the way a subscriber with no profile data would see it:
 * `{{ x | default: 'y' }}` becomes y, `assign` values are used, and every `if` / `elsif`
 * condition counts as false, so an `else` branch shows when there is one.
 * The agent may only use if / elsif / else / endif and assign (prompts/v1.1/system.md).
 */
const TAG = /(\{\{[\s\S]*?\}\}(?!\})|\{%[\s\S]*?%\})/;
const QUOTED = /^(['"])([\s\S]*)\1$/;
const DEFAULT_FILTER = /\|\s*default:\s*(['"])([\s\S]*?)\1/;
const ASSIGN = /^assign\s+(\w+)\s*=\s*([\s\S]+)$/;

interface Frame {
  /** Whether the enclosing block is being shown. */
  parentShown: boolean;
  shown: boolean;
}

function literal(expr: string, vars: Map<string, string>): string {
  const head = expr.split("|")[0]?.trim() ?? "";
  const quoted = QUOTED.exec(head);
  if (quoted) return quoted[2] ?? "";
  const fallback = DEFAULT_FILTER.exec(expr);
  if (fallback) return fallback[2] ?? "";
  return vars.get(head) ?? "";
}

export function renderLiquidPreview(source: string): string {
  const vars = new Map<string, string>();
  const stack: Frame[] = [];
  const shown = () => stack.at(-1)?.shown ?? true;
  let out = "";

  source.split(TAG).forEach((part, i) => {
    if (i % 2 === 0) {
      if (shown()) out += part;
      return;
    }
    if (part.startsWith("{{")) {
      if (shown()) out += literal(part.slice(2, -2).trim(), vars);
      return;
    }
    const body = part.slice(2, -2).replace(/^-|-$/g, "").trim();
    const keyword = body.split(/\s+/)[0];
    const frame = stack.at(-1);
    if (keyword === "if" || keyword === "unless") {
      stack.push({ parentShown: shown(), shown: false });
    } else if (keyword === "else" && frame) {
      frame.shown = frame.parentShown;
    } else if (keyword === "elsif" && frame) {
      frame.shown = false;
    } else if (keyword === "endif" || keyword === "endunless") {
      stack.pop();
    } else if (keyword === "assign" && shown()) {
      const m = ASSIGN.exec(body);
      if (m?.[1] && m[2]) vars.set(m[1], literal(m[2], vars));
    }
  });

  return out.replace(/\n{3,}/g, "\n\n").trim();
}
