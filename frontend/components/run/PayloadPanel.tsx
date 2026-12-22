"use client";

import { CaretRight } from "@phosphor-icons/react";
import { useState } from "react";
import { CodeBlock, LiquidText } from "@/components/ui/CodeBlock";
import { CopyButton } from "@/components/ui/CopyButton";
import { Tabs } from "@/components/ui/Tabs";
import { formatUsd } from "@/lib/format";
import { renderLiquidPreview } from "@/lib/liquid-preview";
import type { CampaignRunResponse } from "@/lib/types";

type Payload = NonNullable<CampaignRunResponse["payload"]>;
type TabId = "preview" | "liquid" | "segment";

const TABS = [
  { value: "preview", label: "Preview" },
  { value: "liquid", label: "Liquid" },
  { value: "segment", label: "Segment JSON" },
] as const;

export function PayloadPanel({ run }: { run: CampaignRunResponse }) {
  const [tab, setTab] = useState<TabId>("preview");
  const payload = run.payload;

  if (!payload) {
    return (
      <div role="alert">
        <p className="text-block text-sm font-medium">No email was produced</p>
        <p className="text-fg-muted mt-1 text-sm">
          {run.error ?? "The agent did not return a valid payload."}
        </p>
      </div>
    );
  }

  const liquidText = `Subject: ${payload.subject}\nPreheader: ${payload.preheader}\n\n${payload.body_liquid}`;
  const segmentText = JSON.stringify(
    { segment_id: payload.segment_id, segment_filters: payload.segment_filters },
    null,
    2,
  );

  return (
    <div>
      <p className="text-fg-subtle mb-2 font-mono text-xs break-all">{payload.campaign_name}</p>
      {run.error ? (
        <p role="alert" className="text-block mb-3 text-sm">
          Agent reported an error: {run.error}
        </p>
      ) : null}
      <div className="relative">
        {tab !== "preview" ? (
          <div className="absolute top-0 right-0">
            <CopyButton
              text={tab === "liquid" ? liquidText : segmentText}
              label={`Copy ${tab === "liquid" ? "Liquid" : "segment JSON"}`}
            />
          </div>
        ) : null}
        <Tabs label="Email view" tabs={TABS} value={tab} onChange={setTab}>
          {tab === "preview" ? (
            <EmailPreview payload={payload} />
          ) : tab === "liquid" ? (
            <CodeBlock label="Liquid">
              <LiquidText text={liquidText} />
            </CodeBlock>
          ) : (
            <CodeBlock label="Segment JSON">{segmentText}</CodeBlock>
          )}
        </Tabs>
      </div>
      <details className="group border-line mt-6 border-t pt-3">
        <summary className="text-fg hover:text-fg-muted flex cursor-pointer list-none items-center gap-1.5 text-sm font-medium">
          <CaretRight
            size={12}
            weight="fill"
            aria-hidden
            className="transition-transform duration-150 group-open:rotate-90"
          />
          Agent notes
        </summary>
        <AgentNotes notes={payload.notes} />
      </details>
    </div>
  );
}

const BULLET = /^\s*[-•*]\s+/;

function AgentNotes({ notes }: { notes: string }) {
  const lines = notes.split("\n").filter((line) => line.trim() !== "");
  if (lines.length === 0) return <p className="text-fg-muted mt-2 text-sm">No notes.</p>;
  if (!lines.every((line) => BULLET.test(line))) {
    // Runs saved before the bulleted format still show as written.
    return <p className="text-fg-muted mt-2 text-sm whitespace-pre-wrap">{notes}</p>;
  }
  return (
    <ul className="text-fg-muted mt-2 list-disc space-y-1 pl-5 text-sm">
      {lines.map((line, i) => (
        <li key={i}>{line.replace(BULLET, "")}</li>
      ))}
    </ul>
  );
}

function EmailPreview({ payload }: { payload: Payload }) {
  return (
    <article className="border-line bg-surface rounded-md border">
      <header className="border-line border-b px-5 py-4">
        <h2 className="text-fg text-base font-medium">{renderLiquidPreview(payload.subject)}</h2>
        <p className="text-fg-muted mt-0.5 text-sm">{renderLiquidPreview(payload.preheader)}</p>
      </header>
      <div className="text-fg px-5 py-4 text-sm leading-6 whitespace-pre-wrap">
        {renderLiquidPreview(payload.body_liquid)}
      </div>
      {payload.products.length > 0 ? (
        <ul className="border-line divide-line divide-y border-t px-5">
          {payload.products.map((p) => (
            <li key={p.sku} className="flex items-baseline gap-3 py-2 text-sm">
              <span className="text-fg">{p.name}</span>
              <span className="text-fg-subtle font-mono text-xs">{p.sku}</span>
              <span className="tabular text-fg ml-auto">{formatUsd(p.price_cents)}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <p className="text-fg-subtle border-line border-t px-5 py-2 text-xs">
        Shown with default values, as a subscriber with no profile data would see it.
      </p>
    </article>
  );
}
