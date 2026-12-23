"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { api } from "@/lib/api";
import { useApiReached } from "@/lib/api-reached";
import { useState } from "react";
import { useElapsedSeconds } from "@/lib/use-elapsed";
import { useFetch } from "@/lib/use-fetch";

const LINKS = [
  { href: "/", label: "Run" },
  { href: "/tests", label: "Tests" },
] as const;

const loadHealth = (signal: AbortSignal) => api.health(signal);

/** A normal check answers well within this; the dot stays gray until then so it doesn't flash red. */
const FIRST_CHECK_SECONDS = 3;

function HealthIndicator() {
  const { data, loading } = useFetch(loadHealth);
  const reached = useApiReached();
  const [startedAt] = useState(() => Date.now());
  const waited = useElapsedSeconds(loading ? startedAt : null);
  // A brief or the run list getting through proves the API is up, even if this check is stuck.
  const up = Boolean(data) || reached;
  const checking = !up && loading && waited < FIRST_CHECK_SECONDS;
  const [label, dot] = up
    ? ["API is up", "bg-ok"]
    : checking
      ? ["Checking API", "bg-line-strong"]
      : ["API is down", "bg-block"];
  return (
    <span role="status" title={label} className="text-fg-muted flex items-center gap-1.5 text-xs">
      <span aria-hidden className={`${dot} size-1.5 rounded-full`} />
      <span aria-hidden>API</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function Nav() {
  const pathname = usePathname();
  return (
    <header className="border-line bg-surface border-b">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2">
        <span className="text-fg text-base font-medium">CampaignOps</span>
        <nav aria-label="Primary" className="flex gap-1">
          {LINKS.map((link) => {
            const active = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`rounded-sm px-3 py-1 text-sm ${
                  active ? "bg-raised text-fg" : "text-fg-muted hover:text-fg"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center gap-4">
          <HealthIndicator />
          <span className="border-line-strong text-fg-muted rounded-sm border px-2 py-0.5 text-xs">
            Unaffiliated demo, mock catalog
          </span>
        </div>
      </div>
    </header>
  );
}
