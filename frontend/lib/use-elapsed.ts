"use client";

import { useEffect, useState } from "react";

/** Whole seconds since `startedAt` (epoch ms), or 0 when not running. */
export function useElapsedSeconds(startedAt: number | null): number {
  const [now, setNow] = useState(0);

  useEffect(() => {
    if (startedAt === null) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [startedAt]);

  if (startedAt === null) return 0;
  return Math.max(0, Math.floor(((now || startedAt) - startedAt) / 1000));
}
