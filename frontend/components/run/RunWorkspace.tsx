"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Skeleton } from "@/components/ui/Skeleton";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/format";
import type { CampaignRunResponse } from "@/lib/types";
import { useElapsedSeconds } from "@/lib/use-elapsed";
import { useFetch } from "@/lib/use-fetch";
import { BriefForm } from "./BriefForm";
import { PayloadPanel } from "./PayloadPanel";
import { RecentRuns } from "./RecentRuns";
import { StepList } from "./StepList";
import { VerdictPanel } from "./VerdictPanel";

type Phase =
  | { kind: "idle" }
  | { kind: "running"; startedAt: number }
  | { kind: "loading" }
  | { kind: "done"; run: CampaignRunResponse }
  | { kind: "error"; message: string };

/** Keep the address bar on the run being shown, so the URL can be shared. */
function rememberRun(runId: string) {
  window.history.replaceState(null, "", `?run=${runId}`);
}

export function RunWorkspace({ initialRunId }: { initialRunId: string | null }) {
  const [brief, setBrief] = useState("");
  const [phase, setPhase] = useState<Phase>(initialRunId ? { kind: "loading" } : { kind: "idle" });
  const latestRequest = useRef(0);

  const loadRecent = useCallback((signal: AbortSignal) => api.listCampaigns(20, signal), []);
  const recent = useFetch(loadRecent);
  const reloadRecent = recent.reload;

  const startedAt = phase.kind === "running" ? phase.startedAt : null;
  const elapsed = useElapsedSeconds(startedAt);
  const running = phase.kind === "running";

  async function run() {
    const id = ++latestRequest.current;
    setPhase({ kind: "running", startedAt: Date.now() });
    try {
      const result = await api.generate(brief.trim());
      if (id !== latestRequest.current) return;
      setPhase({ kind: "done", run: result });
      rememberRun(result.run_id);
      reloadRecent();
    } catch (err) {
      if (id !== latestRequest.current) return;
      setPhase({ kind: "error", message: errorMessage(err) });
    }
  }

  const showRun = useCallback((runId: string) => {
    const id = ++latestRequest.current;
    api.getCampaign(runId).then(
      (result) => {
        if (id !== latestRequest.current) return;
        setBrief(result.brief);
        setPhase({ kind: "done", run: result });
        rememberRun(result.run_id);
      },
      (err: unknown) => {
        if (id !== latestRequest.current) return;
        setPhase({ kind: "error", message: errorMessage(err) });
      },
    );
  }, []);

  useEffect(() => {
    if (initialRunId) showRun(initialRunId);
  }, [initialRunId, showRun]);

  function openPast(runId: string) {
    setPhase({ kind: "loading" });
    showRun(runId);
  }

  const done = phase.kind === "done" ? phase.run : null;
  const busy = phase.kind === "running" || phase.kind === "loading";

  return (
    <div className="lg:divide-line grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_minmax(0,0.9fr)] lg:gap-0 lg:divide-x">
      <div className="space-y-8 lg:pr-8">
        <BriefForm
          brief={brief}
          onBriefChange={setBrief}
          running={running}
          elapsed={elapsed}
          onRun={run}
        />
        <Column title="Steps">
          {done ? (
            <StepList trace={done.trace} />
          ) : busy ? (
            <Placeholder rows={3} />
          ) : (
            <Hint>Each catalog lookup the agent makes is listed here.</Hint>
          )}
        </Column>
        <RecentRuns
          state={recent}
          selectedId={done?.run_id ?? null}
          disabled={running}
          onSelect={openPast}
        />
      </div>

      <div className="lg:px-8">
        {phase.kind === "error" ? (
          <div role="alert">
            <p className="text-block text-sm font-medium">The run failed</p>
            <p className="text-fg-muted mt-1 text-sm">{phase.message}</p>
          </div>
        ) : done ? (
          <PayloadPanel key={done.run_id} run={done} />
        ) : busy ? (
          <div aria-busy="true">
            <Skeleton className="h-96" />
            {running ? (
              <p className="text-fg-subtle mt-2 text-xs">
                Runs usually take 20 to 90 seconds. Results appear all at once.
              </p>
            ) : null}
          </div>
        ) : (
          <Hint>The email appears here, as a subscriber would see it.</Hint>
        )}
      </div>

      <div className="lg:pl-8">
        {done ? (
          <VerdictPanel run={done} />
        ) : busy ? (
          <Placeholder rows={2} />
        ) : (
          <Hint>The pre-send QA verdict appears here.</Hint>
        )}
      </div>
    </div>
  );
}

function Column({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-fg mb-2 text-sm font-medium">{title}</h2>
      {children}
    </section>
  );
}

function Hint({ children }: { children: ReactNode }) {
  return <p className="text-fg-subtle text-sm">{children}</p>;
}

function Placeholder({ rows }: { rows: number }) {
  return (
    <div className="space-y-2" aria-busy="true">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-10" />
      ))}
    </div>
  );
}
