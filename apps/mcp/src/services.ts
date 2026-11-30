import {
  createActivityService,
  createDevBoardService,
  createForgeClient,
  createJournalService,
  createNotesService,
  createProjectMapService,
  createProjectsService,
  createResourcesService,
} from "@forge/core";
import type { ForgeConfig } from "@forge/core";

export function createForgeServices(config: ForgeConfig, accessToken: string, timeZone: string) {
  const client = createForgeClient(config, accessToken);
  return {
    projects: createProjectsService({ client }),
    board: createDevBoardService({ client }),
    activity: createActivityService({ client }),
    resources: createResourcesService({ client }),
    notes: createNotesService({ client }),
    journal: createJournalService({ client, timeZone }),
    projectMap: createProjectMapService({ client }),
  };
}

export type ForgeServices = ReturnType<typeof createForgeServices>;
