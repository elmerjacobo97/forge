import type { SupabaseClient } from "@supabase/supabase-js";
import { asDocKind, asDocStatus, asNullableString, generateShareToken } from "./notes-service.js";
import { asRecord, asRows, errorMessage, stringField, throwIfError } from "./supabase-data.js";
import type {
  Project,
  ProjectCreateInput,
  ProjectUpdateInput,
  SharedProject,
  SharedProjectDoc,
} from "./types.js";

const TABLE = "dev_board_projects";
const COLUMNS = "id,name,description,share_token,shared_at,created_at";

export const PROJECT_HAS_TICKETS_MESSAGE =
  "Cannot delete a project that still has tickets. Delete its tickets first.";

export function mapRowToProject(value: unknown): Project {
  const row = asRecord(value, "project row");
  return {
    id: stringField(row, "id", "project row"),
    name: stringField(row, "name", "project row"),
    description: stringField(row, "description", "project row"),
    shareToken: asNullableString(row.share_token, "share_token", "project row"),
    sharedAt: asNullableString(row.shared_at, "shared_at", "project row"),
    createdAt: stringField(row, "created_at", "project row"),
  };
}

function mapSharedProjectDoc(value: unknown): SharedProjectDoc {
  const row = asRecord(value, "shared project doc");
  return {
    shareToken: stringField(row, "shareToken", "shared project doc"),
    title: stringField(row, "title", "shared project doc"),
    kind: asDocKind(row.kind, "shared project doc"),
    status: asDocStatus(row.status, "shared project doc"),
    updatedAt: stringField(row, "updatedAt", "shared project doc"),
  };
}

function mapSharedProject(value: unknown): SharedProject {
  const row = asRecord(value, "shared project");
  return {
    name: stringField(row, "name", "shared project"),
    // Numeric order keeps "S3-2" before "S3-17", which the database cannot do by default.
    docs: asRows(row.docs, "shared project docs")
      .map(mapSharedProjectDoc)
      .sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true })),
  };
}

export type ProjectsServiceDeps = { client: SupabaseClient };

export function createProjectsService({ client }: ProjectsServiceDeps) {
  async function get(id: string): Promise<Project> {
    const response = await client.from(TABLE).select(COLUMNS).eq("id", id).maybeSingle();
    throwIfError(response.error, "Failed to get project.");
    const data: unknown = response.data;
    if (data === null) throw new Error("Project not found.");
    return mapRowToProject(data);
  }

  return {
    async list(): Promise<Project[]> {
      const response = await client
        .from(TABLE)
        .select(COLUMNS)
        .order("created_at", { ascending: false });
      throwIfError(response.error, "Failed to list projects.");
      const data: unknown = response.data;
      return asRows(data, "project list").map(mapRowToProject);
    },

    get,

    async create(input: ProjectCreateInput): Promise<Project> {
      const response = await client
        .from(TABLE)
        .insert([{ name: input.name, description: input.description }])
        .select(COLUMNS)
        .single();
      throwIfError(response.error, "Failed to create project.");
      const data: unknown = response.data;
      return mapRowToProject(data);
    },

    async update(id: string, input: ProjectUpdateInput): Promise<Project> {
      const changes: Record<string, string> = {};
      if (input.name !== undefined) changes.name = input.name;
      if (input.description !== undefined) changes.description = input.description;
      if (Object.keys(changes).length === 0) {
        throw new Error("Nothing to update. Provide at least one field.");
      }

      await get(id);
      const response = await client
        .from(TABLE)
        .update(changes)
        .eq("id", id)
        .select(COLUMNS)
        .single();
      throwIfError(response.error, "Failed to update project.");
      const data: unknown = response.data;
      return mapRowToProject(data);
    },

    async enableShare(id: string, options: { regenerate?: boolean } = {}): Promise<Project> {
      const existing = await get(id);
      const token =
        existing.shareToken && !options.regenerate ? existing.shareToken : generateShareToken();
      const response = await client
        .from(TABLE)
        .update({ share_token: token, shared_at: new Date().toISOString() })
        .eq("id", id)
        .select(COLUMNS)
        .single();
      throwIfError(response.error, "Failed to enable project sharing.");
      const data: unknown = response.data;
      return mapRowToProject(data);
    },

    async disableShare(id: string): Promise<Project> {
      await get(id);
      const response = await client
        .from(TABLE)
        .update({ shared_at: null })
        .eq("id", id)
        .select(COLUMNS)
        .single();
      throwIfError(response.error, "Failed to disable project sharing.");
      const data: unknown = response.data;
      return mapRowToProject(data);
    },

    async getSharedProject(token: string): Promise<SharedProject | null> {
      const response = await client.rpc("get_shared_project", { p_token: token });
      throwIfError(response.error, "Failed to load shared project.");
      const data: unknown = response.data;
      if (data === null || data === undefined) return null;
      return mapSharedProject(data);
    },

    async delete(id: string): Promise<void> {
      const response = await client.rpc("delete_empty_dev_board_project", {
        p_project_id: id,
      });
      if (response.error) {
        const message = errorMessage(response.error, "Failed to delete project.");
        if (message.includes("Project has tickets")) {
          throw new Error(PROJECT_HAS_TICKETS_MESSAGE);
        }
        throw new Error(message);
      }
      if (response.data !== true) {
        throw new Error("Invalid project delete response.");
      }
    },
  };
}

export type ProjectsService = ReturnType<typeof createProjectsService>;
