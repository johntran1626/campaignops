import type { ReactNode } from "react";

export type Tone = "ok" | "block" | "warn" | "neutral" | "accent";

const TONES: Record<Tone, string> = {
  ok: "border-ok/40 text-ok",
  block: "border-block/40 text-block",
  warn: "border-warn/40 text-warn",
  neutral: "border-line-strong text-fg-muted",
  accent: "border-accent/40 text-accent",
};

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 text-xs font-medium whitespace-nowrap ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}
