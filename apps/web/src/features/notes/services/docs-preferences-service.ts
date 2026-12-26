import "server-only";

import { cookies } from "next/headers";

import {
  DOCS_LIST_HIDDEN_COOKIE,
  OPEN_DOC_GROUPS_COOKIE,
  type DocsPreferences,
} from "../utils/docs-preferences";

export async function getDocsPreferences(): Promise<DocsPreferences> {
  const store = await cookies();
  return {
    listHidden: store.get(DOCS_LIST_HIDDEN_COOKIE)?.value ?? "",
    openGroups: store.get(OPEN_DOC_GROUPS_COOKIE)?.value ?? "",
  };
}
