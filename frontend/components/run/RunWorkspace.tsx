"use client";

import { useCallback, useRef, useState } from "react";
import { Notice, Skeleton } from "@/components/ui/Panel";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/format";
import type { CampaignRunResponse, PromptVersion } from "@/lib/types";
import { useElapsedSeconds } from "@/lib/use-elapsed";
import { useFetch } from "@/lib/use-fetch";
import { BriefForm } from "./BriefForm";
import { PayloadPanel } from "./PayloadPanel";
import { QaPanel } from "./QaPanel";
import { RecentRuns } from "./RecentRuns";
import { TraceList } from "./TraceList";

type Phase =
  | { kind: "idle" }
  | { kind: "running"; startedAt: number }
  | { kind: "loading" }
  | { kind: "done"; run: CampaignRunResponse }
  | { kind: "error"; message: string };

export function RunWorkspace() {
  const [brief, setBrief] = useState("");
  const [version, setVersion] = useState<PromptVersion>("v1.1");
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const latestRequest = useRef(0);

  const loadRecent = useCallback(() => api.listCampaigns(20), []);
  const recent = useFetch(loadRecent);
  const reloadRecent = recent.reload;

  const startedAt = phase.kind === "running" ? phase.startedAt : null;
  const elapsed = useElapsedSeconds(startedAt);
  const running = phase.kind === "running";

  async function run() {
    const id = ++latestRequest.current;
    setPhase({ kind: "running", startedAt: Date.now() });
    try {
      const result = await api.generate(brief.trim(), version);
      if (id !== latestRequest.current) return;
      setPhase({ kind: "done", run: result });
      reloadRecent();
    } catch (err) {
      if (id !== latestRequest.current) return;
      setPhase({ kind: "error", message: errorMessage(err) });
    }
  }

  async function openPast(runId: string) {
    const id = ++latestRequest.current;
    setPhase({ kind: "loading" });
    try {
      const result = await api.getCampaign(runId);
      if (id !== latestRequest.current) return;
      setBrief(result.brief);
      setVersion(result.prompt_version);
      setPhase({ kind: "done", run: result });
    } catch (err) {
      if (id !== latestRequest.current) return;
      setPhase({ kind: "error", message: errorMessage(err) });
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <BriefForm
          brief={brief}
          onBriefChange={setBrief}
          version={version}
          onVersionChange={setVersion}
          running={running}
          elapsed={elapsed}
          onRun={run}
        />
        <RecentRuns
          state={recent}
          selectedId={phase.kind === "done" ? phase.run.run_id : null}
          disabled={running}
          onSelect={openPast}
        />
      </div>
      <Results phase={phase} />
    </div>
  );
}

function Results({ phase }: { phase: Phase }) {
  if (phase.kind === "idle" || phase.kind === "running") {
    return phase.kind === "idle" ? (
      <Notice tone="neutral" title="No run yet">
        Paste a brief or pick a sample, then run the agent. The tool trace, Braze payload and QA
        verdict appear here.
      </Notice>
    ) : null;
  }
  if (phase.kind === "loading") {
    return (
      <div className="grid gap-4 xl:grid-cols-3" aria-busy="true">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-80" />
        ))}
      </div>
    );
  }
  if (phase.kind === "error") {
    return (
      <Notice tone="block" title="The run failed">
        {phase.message}
      </Notice>
    );
  }
  const { run } = phase;
  return (
    <div className="grid items-start gap-4 xl:grid-cols-3">
      <TraceList trace={run.trace} />
      <PayloadPanel key={run.run_id} run={run} />
      <QaPanel run={run} />
    </div>
  );
}
