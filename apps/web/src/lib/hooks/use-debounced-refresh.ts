import { useCallback, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

const REFRESH_DEBOUNCE_MS = 150;

/** Returns a stable function that reloads the server data once after a burst of calls. */
export function useDebouncedRefresh(): () => void {
  const router = useRouter();
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  return useCallback(() => {
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => router.refresh(), REFRESH_DEBOUNCE_MS);
  }, [router]);
}
