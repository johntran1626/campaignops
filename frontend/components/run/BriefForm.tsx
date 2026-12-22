"use client";

import { Play } from "@phosphor-icons/react";
import { PROMPT_VERSIONS, type PromptVersion } from "@/lib/types";

const MIN_LENGTH = 10;
const MAX_LENGTH = 4000;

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
    >
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <label htmlFor="brief" className="text-fg text-sm font-medium">
          Brief
        </label>
        <span className="tabular text-fg-subtle text-xs">
          {brief.length} / {MAX_LENGTH}
        </span>
      </div>
      <textarea
        id="brief"
        value={brief}
        onChange={(e) => onBriefChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) e.currentTarget.form?.requestSubmit();
        }}
        disabled={running}
        rows={7}
        maxLength={MAX_LENGTH}
        placeholder="Describe the campaign you want: what to promote, who it's for, the tone."
        className="border-line-strong bg-surface text-fg placeholder:text-fg-subtle focus:border-fg-subtle w-full resize-y rounded-md border p-3 text-sm outline-none disabled:opacity-60"
      />
      <div className="mt-3 flex items-center gap-3">
        <button
          type="submit"
          disabled={!valid || running}
          className="bg-accent hover:bg-accent-strong text-surface inline-flex min-w-32 items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Play size={14} weight="fill" aria-hidden />
          {running ? "Running" : "Run agent"}
        </button>
        {running ? (
          <span role="status" className="tabular text-fg-muted text-sm">
            {elapsed}s
          </span>
        ) : null}
        <label className="text-fg-subtle ml-auto flex items-center gap-2 text-xs">
          Prompt
          <select
            value={version}
            onChange={(e) => {
              const next = PROMPT_VERSIONS.find((v) => v === e.target.value);
              if (next) onVersionChange(next);
            }}
            disabled={running}
            className="border-line-strong bg-surface text-fg rounded-sm border px-1.5 py-1 text-xs disabled:opacity-60"
          >
            {PROMPT_VERSIONS.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!running && length > 0 && length < MIN_LENGTH ? (
        <p className="text-fg-muted mt-2 text-xs">Briefs need at least {MIN_LENGTH} characters.</p>
      ) : null}
    </form>
  );
}
