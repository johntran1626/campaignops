"use client";

import { useState } from "react";
import { CodeBlock, LiquidText } from "@/components/ui/CodeBlock";
import { CopyButton } from "@/components/ui/CopyButton";
import { Notice, Panel } from "@/components/ui/Panel";
import { Tabs } from "@/components/ui/Tabs";
import type { CampaignRunResponse } from "@/lib/types";

type Payload = NonNullable<CampaignRunResponse["payload"]>;
type TabId = "liquid" | "json";

const TABS = [
  { value: "liquid", label: "Liquid" },
  { value: "json", label: "JSON" },
] as const;

function Field({ label, text }: { label: string; text: string }) {
  return (
    <div>
      <p className="text-fg-muted mb-1 text-xs">{label}</p>
      <CodeBlock label={label}>
        <LiquidText text={text} />
      </CodeBlock>
    </div>
  );
}

export function PayloadPanel({ run }: { run: CampaignRunResponse }) {
  const [tab, setTab] = useState<TabId>("liquid");
  const payload = run.payload;

  if (!payload) {
    return (
      <Panel title="Braze payload">
        <Notice tone="block" title="No payload was produced">
          {run.error ?? "The agent did not return a valid payload."}
        </Notice>
      </Panel>
    );
  }

  const liquidText = `Subject: ${payload.subject}\nPreheader: ${payload.preheader}\n\n${payload.body_liquid}`;
  const jsonText = JSON.stringify(
    {
      campaign_name: payload.campaign_name,
      segment_id: payload.segment_id,
      segment_filters: payload.segment_filters,
      products: payload.products,
    },
    null,
    2,
  );

  return (
    <Panel
      title="Braze payload"
      action={<CopyButton text={tab === "liquid" ? liquidText : jsonText} label={`Copy ${tab}`} />}
    >
      {run.error ? (
        <div className="mb-3">
          <Notice tone="block" title="Agent reported an error">
            {run.error}
          </Notice>
        </div>
      ) : null}
      <Tabs label="Payload format" tabs={TABS} value={tab} onChange={setTab}>
        {tab === "liquid" ? (
          <LiquidTab payload={payload} />
        ) : (
          <CodeBlock label="Payload JSON">{jsonText}</CodeBlock>
        )}
      </Tabs>
      <NotesBlock notes={payload.notes} />
    </Panel>
  );
}

function LiquidTab({ payload }: { payload: Payload }) {
  return (
    <div className="space-y-3">
      <Field label="Subject" text={payload.subject} />
      <Field label="Preheader" text={payload.preheader} />
      <Field label="Body" text={payload.body_liquid} />
    </div>
  );
}

function NotesBlock({ notes }: { notes: string }) {
  return (
    <div className="border-line mt-4 border-t pt-3">
      <p className="text-fg-muted mb-1 text-xs">Agent notes</p>
      <p className="text-fg text-sm whitespace-pre-wrap">{notes || "No notes."}</p>
    </div>
  );
}
