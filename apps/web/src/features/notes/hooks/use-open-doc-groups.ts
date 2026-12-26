import { useEffect } from "react";
import { z } from "zod";

import { getCookieValue, setCookieValue, useCookieValue } from "@/lib/hooks/use-cookie-value";
import { useDocs } from "../components/docs-provider";
import { OPEN_DOC_GROUPS_COOKIE } from "../utils/docs-preferences";

const openGroupsSchema = z.array(z.string());

function parseOpenGroups(value: string): string[] {
  try {
    return openGroupsSchema.parse(JSON.parse(value));
  } catch {
    return [];
  }
}

function setGroupOpen(key: string, isOpen: boolean) {
  const groups = parseOpenGroups(getCookieValue(OPEN_DOC_GROUPS_COOKIE));
  if (groups.includes(key) === isOpen) return;

  const nextGroups = isOpen ? [...groups, key] : groups.filter((group) => group !== key);
  setCookieValue(OPEN_DOC_GROUPS_COOKIE, JSON.stringify(nextGroups));
}

/** Groups the user left open. Opening a doc also opens its group, so the doc is never hidden. */
export function useOpenDocGroups(activeGroupKey: string | null) {
  const { preferences } = useDocs();
  // The server cannot run the effect below, so its value already includes the open doc's group.
  const serverGroups = parseOpenGroups(preferences.openGroups);
  if (activeGroupKey && !serverGroups.includes(activeGroupKey)) serverGroups.push(activeGroupKey);
  const openGroups = parseOpenGroups(
    useCookieValue(OPEN_DOC_GROUPS_COOKIE, JSON.stringify(serverGroups)),
  );

  useEffect(() => {
    if (activeGroupKey) setGroupOpen(activeGroupKey, true);
  }, [activeGroupKey]);

  function isGroupOpen(key: string): boolean {
    return openGroups.includes(key);
  }

  return { isGroupOpen, setGroupOpen };
}
