import { notFound, redirect } from "next/navigation";

import { getCurrentUser } from "@/features/auth/server";
import { projectsService } from "@/features/dev-board/services/projects-service";
import { ProjectDocsView } from "@/features/notes/components/project-docs-view";
import { parseNoteFilters } from "@/features/notes/schemas/note-filters";
import { getDocsPreferences } from "@/features/notes/services/docs-preferences-service";
import { notesService } from "@/features/notes/services/notes-service";
import { projectShareService } from "@/features/notes/services/project-share-service";
import { selectDoc } from "@/features/notes/utils/select-doc";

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

  const [{ docs, tags }, share, preferences] = await Promise.all([
    notesService.listDocs(filters),
    projectShareService.getShare(project.id),
    getDocsPreferences(),
  ]);
  const { selectedDoc, comments } = await selectDoc({
    docId: filters.doc,
    docs,
    projectId: project.id,
  });

  return (
    <ProjectDocsView
      userId={user.id}
      project={{ id: project.id, name: project.name }}
      share={share}
      docs={docs}
      selectedDoc={selectedDoc}
      comments={comments}
      filters={filters}
      tags={tags}
      preferences={preferences}
    />
  );
}
