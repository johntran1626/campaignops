"use client";

import { useCallback, useEffect, useState } from "react";
import { errorMessage } from "./format";

interface Settled<T> {
  nonce: number;
  data?: T;
  error?: string;
}

export interface FetchState<T> {
  data: T | undefined;
  error: string | undefined;
  loading: boolean;
  reload: () => void;
}

export function useFetch<T>(load: (signal: AbortSignal) => Promise<T>): FetchState<T> {
  const [nonce, setNonce] = useState(0);
  const [settled, setSettled] = useState<Settled<T> | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    load(signal).then(
      (data) => !signal.aborted && setSettled({ nonce, data }),
      (err: unknown) => !signal.aborted && setSettled({ nonce, error: errorMessage(err) }),
    );
    return () => controller.abort();
  }, [load, nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return {
    data: settled?.data,
    error: settled?.error,
    loading: settled?.nonce !== nonce,
    reload,
  };
}
