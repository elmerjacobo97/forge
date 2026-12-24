import type { DocSummary, NoteProject } from "../types";

export const PERSONAL_GROUP_KEY = "personal";

export interface DocGroup {
  key: string;
  label: string;
  docs: DocSummary[];
}

/** Numeric order puts "S1-2" before "S1-11". */
const titleCollator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

export function getDocGroupKey(doc: Pick<DocSummary, "projectId">): string {
  return doc.projectId ?? PERSONAL_GROUP_KEY;
}

/** Personal docs first, then one group per project. Groups and docs are sorted by name. */
export function groupDocs(docs: DocSummary[], projects: NoteProject[]): DocGroup[] {
  const projectNames = new Map(projects.map(({ id, name }) => [id, name]));
  const docsByGroup = new Map<string, DocSummary[]>();
  for (const doc of docs) {
    const key = getDocGroupKey(doc);
    docsByGroup.set(key, [...(docsByGroup.get(key) ?? []), doc]);
  }

  return Array.from(docsByGroup, ([key, groupedDocs]) => ({
    key,
    label: key === PERSONAL_GROUP_KEY ? "Personal" : (projectNames.get(key) ?? "Project"),
    docs: [...groupedDocs].sort((a, b) => titleCollator.compare(a.title, b.title)),
  })).sort((a, b) => {
    if (a.key === PERSONAL_GROUP_KEY) return -1;
    if (b.key === PERSONAL_GROUP_KEY) return 1;
    return titleCollator.compare(a.label, b.label);
  });
}
