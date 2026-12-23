export interface ProjectSection {
  name: string;
  path: string;
}

/** The first section is the project's home. */
export function getProjectSections(projectId: string): ProjectSection[] {
  const home = `/dev-board/${projectId}`;
  return [
    { name: "Board", path: home },
    { name: "Docs", path: `${home}/docs` },
    { name: "Analytics", path: `${home}/analytics` },
  ];
}

export function findProjectByPath<T extends { id: string }>(
  projects: T[],
  path: string,
): T | undefined {
  return projects.find((project) =>
    getProjectSections(project.id).some((section) => section.path === path),
  );
}
