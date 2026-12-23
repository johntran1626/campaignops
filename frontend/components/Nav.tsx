"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { api } from "@/lib/api";
import { useState } from "react";
import { useElapsedSeconds } from "@/lib/use-elapsed";
import { useFetch } from "@/lib/use-fetch";

const LINKS = [
  { href: "/", label: "Run" },
  { href: "/tests", label: "Tests" },
] as const;

const loadHealth = (signal: AbortSignal) => api.health(signal);

/** Free Render usually wakes within a minute; past this, say so but keep trying. */
const SLOW_WAKE_SECONDS = 90;

function HealthIndicator() {
  const { data, error, loading } = useFetch(loadHealth);
  const [startedAt] = useState(() => Date.now());
  const waited = useElapsedSeconds(loading ? startedAt : null);
  if (loading && waited >= SLOW_WAKE_SECONDS) {
    return (
      <span role="status" className="text-block flex items-center gap-1.5 text-xs">
        <span aria-hidden className="bg-block size-1.5 rounded-full" />
        API unreachable, still trying
      </span>
    );
  }
  if (loading) {
    return (
      <span role="status" className="tabular text-fg-subtle text-xs">
        {waited < 3 ? "Connecting to API" : `API waking up from sleep, ${waited}s`}
      </span>
    );
  }
  if (error || !data) {
    return (
      <span className="text-block flex items-center gap-1.5 text-xs" title={error}>
        <span aria-hidden className="bg-block size-1.5 rounded-full" />
        API unreachable
      </span>
    );
  }
  return (
    <span
      className="text-fg-muted flex items-center gap-1.5 text-xs"
      title={`catalog: ${data.catalog_source}, store: ${data.store}`}
    >
      <span aria-hidden className="bg-ok size-1.5 rounded-full" />
      API ok, {data.model}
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
