"use client";

import { Play } from "@phosphor-icons/react";
import { Segmented } from "@/components/ui/Segmented";
import { SAMPLE_BRIEFS } from "@/lib/sample-briefs";
import { PROMPT_VERSIONS, type PromptVersion } from "@/lib/types";

const MIN_LENGTH = 10;
const MAX_LENGTH = 4000;
const VERSION_OPTIONS = PROMPT_VERSIONS.map((v) => ({ value: v, label: v }));

export function BriefForm({
  brief,
  onBriefChange,
  version,
  onVersionChange,
  running,
  elapsed,
  onRun,
}: {
  brief: string;
  onBriefChange: (value: string) => void;
  version: PromptVersion;
  onVersionChange: (value: PromptVersion) => void;
  running: boolean;
  elapsed: number;
  onRun: () => void;
}) {
  const length = brief.trim().length;
  const valid = length >= MIN_LENGTH && brief.length <= MAX_LENGTH;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (valid && !running) onRun();
      }}
      className="border-line bg-surface rounded-md border p-4"
    >
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <label htmlFor="brief" className="text-fg text-sm font-medium">
          Campaign brief
        </label>
        <span className="tabular text-fg-subtle text-xs">
          {brief.length} / {MAX_LENGTH}
        </span>
      </div>
      <textarea
        id="brief"
        value={brief}
        onChange={(e) => onBriefChange(e.target.value)}
        disabled={running}
        rows={5}
        maxLength={MAX_LENGTH}
        placeholder="Paste the Slack ask as-is. Typos and missing details are fine."
        className="border-line-strong bg-page text-fg placeholder:text-fg-subtle w-full resize-y rounded-sm border p-3 text-sm disabled:opacity-60"
      />
      <div
        className="mt-2 flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Sample briefs"
      >
        <span className="text-fg-muted text-xs">Samples</span>
        {SAMPLE_BRIEFS.map((s) => (
          <button
            key={s.label}
            type="button"
            disabled={running}
            onClick={() => onBriefChange(s.text)}
            className="border-line-strong text-fg-muted hover:bg-raised hover:text-fg rounded-sm border px-2 py-1 text-xs disabled:opacity-60"
          >
            {s.label}
          </button>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <Segmented
          legend="Prompt version"
          options={VERSION_OPTIONS}
          value={version}
          onChange={onVersionChange}
          disabled={running}
        />
        <button
          type="submit"
          disabled={!valid || running}
          className="bg-accent-strong text-page hover:bg-accent inline-flex min-w-32 items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Play size={16} weight="fill" aria-hidden />
          {running ? "Running" : "Run agent"}
        </button>
      </div>
      {!running && length > 0 && length < MIN_LENGTH ? (
        <p className="text-fg-muted mt-2 text-xs">Briefs need at least {MIN_LENGTH} characters.</p>
      ) : null}
      {running ? <RunProgress elapsed={elapsed} /> : null}
    </form>
  );
}

function RunProgress({ elapsed }: { elapsed: number }) {
  return (
    <div role="status" className="border-line mt-4 border-t pt-3">
      <div className="mb-2 flex items-baseline justify-between text-sm">
        <span className="text-fg">Agent is working with the catalog tools</span>
        <span className="tabular text-fg-muted">{elapsed}s</span>
      </div>
      <div className="bg-raised h-1 overflow-hidden rounded-full">
        <div className="progress-bar bg-accent h-full w-1/4 rounded-full" />
      </div>
      <p className="text-fg-subtle mt-2 text-xs">
        Runs usually take 20 to 90 seconds. Results appear all at once.
      </p>
    </div>
  );
}
