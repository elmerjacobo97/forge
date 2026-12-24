import { notFound, redirect } from "next/navigation";

import { getCurrentUser } from "@/features/auth/server";
import { projectsService } from "@/features/dev-board/services/projects-service";
import { ProjectDocsView } from "@/features/notes/components/project-docs-view";
import { parseNoteFilters } from "@/features/notes/schemas/note-filters";
import { notesService } from "@/features/notes/services/notes-service";
import { projectShareService } from "@/features/notes/services/project-share-service";
import { selectDoc } from "@/features/notes/utils/select-doc";
import { parseVisibleParam } from "@/lib/pagination";

export default async function DevBoardProjectDocsPage({
  params,
  searchParams,
}: {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ projectId }, user, resolvedSearchParams] = await Promise.all([
    params,
    getCurrentUser(),
    searchParams,
  ]);
  if (!user) redirect("/login");

  const project = await projectsService.getProject(projectId);
  if (!project) notFound();

  const parsedFilters = parseNoteFilters(resolvedSearchParams);
  const filters = { ...parsedFilters, project: project.id };
  const visible = parseVisibleParam(resolvedSearchParams.visible);

  const [{ notes, tags, total }, share] = await Promise.all([
    notesService.fetchNotesPage(filters, visible),
    projectShareService.getShare(project.id),
  ]);
  const selectedDoc = await selectDoc({
    docId: filters.doc,
    notes,
    projectId: project.id,
  });
  const comments = selectedDoc ? await notesService.listComments(selectedDoc.id) : [];

  return (
    <ProjectDocsView
      userId={user.id}
      project={{ id: project.id, name: project.name }}
      share={share}
      notes={notes}
      selectedDoc={selectedDoc}
      comments={comments}
      filters={filters}
      tags={tags}
      total={total}
    />
  );
}
