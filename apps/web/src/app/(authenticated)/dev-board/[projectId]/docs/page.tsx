import { notFound } from "next/navigation";

import { projectsService } from "@/features/dev-board/services/projects-service";
import { ProjectDocsView } from "@/features/notes/components/project-docs-view";
import { parseNoteFilters } from "@/features/notes/schemas/note-filters";
import { notesService } from "@/features/notes/services/notes-service";
import { parseVisibleParam } from "@/lib/pagination";

export default async function DevBoardProjectDocsPage({
  params,
  searchParams,
}: {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { projectId } = await params;
  const project = await projectsService.getProject(projectId);
  if (!project) notFound();

  const resolvedSearchParams = await searchParams;
  const parsedFilters = parseNoteFilters(resolvedSearchParams);
  const filters = { ...parsedFilters, project: project.id };
  const visible = parseVisibleParam(resolvedSearchParams.visible);

  const { notes, tags, total } = await notesService.fetchNotesPage(filters, visible);
  const selectedDoc =
    (filters.doc ? notes.find((doc) => doc.id === filters.doc) : undefined) ?? notes[0] ?? null;
  const comments = selectedDoc ? await notesService.listComments(selectedDoc.id) : [];

  return (
    <ProjectDocsView
      project={{ id: project.id, name: project.name }}
      notes={notes}
      selectedDoc={selectedDoc}
      comments={comments}
      filters={filters}
      tags={tags}
      total={total}
    />
  );
}
