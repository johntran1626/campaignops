import type { ReactNode } from "react";

export function CodeBlock({ children, label }: { children: ReactNode; label: string }) {
  return (
    <pre
      tabIndex={0}
      aria-label={label}
      className="border-line bg-page text-fg-muted max-h-96 overflow-auto rounded-sm border p-3 font-mono text-xs leading-5 break-words whitespace-pre-wrap"
    >
      {children}
    </pre>
  );
}

const LIQUID_TAG = /(\{\{[\s\S]*?\}\}(?!\})|\{%[\s\S]*?%\})/;

export function LiquidText({ text }: { text: string }) {
  const parts = text.split(LIQUID_TAG);
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <span key={i} className="text-accent">
            {part}
          </span>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
}
