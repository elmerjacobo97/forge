export const DOCS_LIST_HIDDEN_COOKIE = "forge_docs_list_hidden";
export const OPEN_DOC_GROUPS_COOKIE = "forge_open_doc_groups";

/** The saved choices of the Docs screen, as the cookies hold them. */
export interface DocsPreferences {
  listHidden: string;
  openGroups: string;
}
