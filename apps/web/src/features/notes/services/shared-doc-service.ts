import "server-only";

import {
  createNotesService,
  createProjectsService,
  type DocComment,
  type SharedDoc,
  type SharedDocCommentInput,
  type SharedProject,
} from "@forge/core";
import { createClient } from "@supabase/supabase-js";

import { supabaseEnv } from "@/lib/supabase/config";

function createAnonClient() {
  const { url, key } = supabaseEnv();
  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

function createAnonNotesService() {
  return createNotesService({ client: createAnonClient() });
}

export const sharedDocService = {
  async getSharedDoc(token: string): Promise<SharedDoc | null> {
    return createAnonNotesService().getSharedDoc(token);
  },

  async getSharedProject(token: string): Promise<SharedProject | null> {
    return createProjectsService({ client: createAnonClient() }).getSharedProject(token);
  },

  async addSharedDocComment(token: string, input: SharedDocCommentInput): Promise<DocComment> {
    return createAnonNotesService().addSharedDocComment(token, input);
  },
};
