import { useSyncExternalStore } from "react";

let reached = false;
const listeners = new Set<() => void>();

/** Called on every successful API response, whichever request it came from. */
export function markApiReached() {
  if (reached) return;
  reached = true;
  listeners.forEach((notify) => notify());
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}

/** True once any API request has succeeded since the page loaded. */
export function useApiReached(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => reached,
    () => false,
  );
}
