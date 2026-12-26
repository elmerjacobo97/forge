import { redirect } from "next/navigation";

import { getCurrentUser } from "@/features/auth/server";
import { projectsService } from "@/features/dev-board/services/projects-service";
import { DocsProvider } from "@/features/notes/components/docs-provider";
import { Notes } from "@/features/notes/notes";
import { parseNoteFilters } from "@/features/notes/schemas/note-filters";
import { getDocsPreferences } from "@/features/notes/services/docs-preferences-service";
import { notesService } from "@/features/notes/services/notes-service";
import { selectDoc } from "@/features/notes/utils/select-doc";

export default async function DocsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [params, user] = await Promise.all([searchParams, getCurrentUser()]);
  if (!user) redirect("/login");

  const filters = parseNoteFilters(params);
  const [{ docs, tags }, projects, preferences] = await Promise.all([
    notesService.listDocs(filters),
    projectsService.listProjects(),
    getDocsPreferences(),
  ]);

  const { selectedDoc, comments } = await selectDoc({ docId: filters.doc, docs });

  return (
    <DocsProvider
      filters={filters}
      tags={tags}
      projects={projects.map(({ id, name }) => ({ id, name }))}
      preferences={preferences}
    >
      <Notes
        docs={docs}
        selectedDoc={selectedDoc}
        comments={comments}
      />
    </DocsProvider>
  );
}
