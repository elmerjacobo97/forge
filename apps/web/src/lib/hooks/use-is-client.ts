import { useSyncExternalStore } from "react";

const emptySubscribe = () => () => {};

/** False on the server and during hydration, so text that depends on the browser can wait. */
export function useIsClient(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}
