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

export function useFetch<T>(load: () => Promise<T>): FetchState<T> {
  const [nonce, setNonce] = useState(0);
  const [settled, setSettled] = useState<Settled<T> | null>(null);

  useEffect(() => {
    let live = true;
    load().then(
      (data) => live && setSettled({ nonce, data }),
      (err: unknown) => live && setSettled({ nonce, error: errorMessage(err) }),
    );
    return () => {
      live = false;
    };
  }, [load, nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return {
    data: settled?.data,
    error: settled?.error,
    loading: settled?.nonce !== nonce,
    reload,
  };
}
