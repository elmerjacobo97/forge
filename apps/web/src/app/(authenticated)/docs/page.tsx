import { redirect } from "next/navigation";

import { getCurrentUser } from "@/features/auth/server";
import { projectsService } from "@/features/dev-board/services/projects-service";
import { Notes } from "@/features/notes/notes";
import { parseNoteFilters } from "@/features/notes/schemas/note-filters";
import { notesService } from "@/features/notes/services/notes-service";
import { selectDoc } from "@/features/notes/utils/select-doc";
import { parseVisibleParam } from "@/lib/pagination";

export default async function DocsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [params, user] = await Promise.all([searchParams, getCurrentUser()]);
  if (!user) redirect("/login");

  const filters = parseNoteFilters(params);
  const visible = parseVisibleParam(params.visible);
  const [{ notes, tags, total }, projects] = await Promise.all([
    notesService.fetchNotesPage(filters, visible),
    projectsService.listProjects(),
  ]);

  const selectedDoc = await selectDoc({ docId: filters.doc, notes });
  const comments = selectedDoc ? await notesService.listComments(selectedDoc.id) : [];

  return (
    <Notes
      userId={user.id}
      notes={notes}
      selectedDoc={selectedDoc}
      comments={comments}
      filters={filters}
      tags={tags}
      projects={projects.map(({ id, name }) => ({ id, name }))}
      total={total}
    />
  );
}
