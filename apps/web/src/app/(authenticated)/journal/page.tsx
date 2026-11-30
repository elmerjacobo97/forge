import { z } from "zod";

import { projectsService } from "@/features/dev-board/services/projects-service";
import { Journal } from "@/features/journal/journal";
import { journalService, todayInJournalZone } from "@/features/journal/services/journal-service";
import { resolveWeekStart } from "@/features/journal/utils/journal-week";

function singleParam(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

export default async function JournalPage({ searchParams }: PageProps<"/journal">) {
  const params = await searchParams;
  const today = todayInJournalZone();
  const weekStart = resolveWeekStart(singleParam(params.week), today);
  const parsedProject = z.uuid().safeParse(singleParam(params.project));
  const projectId = parsedProject.success ? parsedProject.data : undefined;

  const [weekLog, projects] = await Promise.all([
    journalService.fetchWeekLog(weekStart, projectId),
    projectsService.listProjects(),
  ]);

  return (
    <Journal
      weekLog={weekLog}
      today={today}
      projectId={projectId}
      projects={projects.map(({ id, name }) => ({ id, name }))}
    />
  );
}
