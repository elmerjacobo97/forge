import { getCookieValue, setCookieValue, useCookieValue } from "@/lib/hooks/use-cookie-value";
import { useDocs } from "../components/docs-provider";
import { DOCS_LIST_HIDDEN_COOKIE } from "../utils/docs-preferences";

function toggleList() {
  const isHidden = getCookieValue(DOCS_LIST_HIDDEN_COOKIE) === "1";
  setCookieValue(DOCS_LIST_HIDDEN_COOKIE, isHidden ? "0" : "1");
}

/** Whether the user hid the docs list to give the doc more width. */
export function useDocsListVisibility() {
  const { preferences } = useDocs();
  const isListHidden = useCookieValue(DOCS_LIST_HIDDEN_COOKIE, preferences.listHidden) === "1";
  return { isListHidden, toggleList };
}
