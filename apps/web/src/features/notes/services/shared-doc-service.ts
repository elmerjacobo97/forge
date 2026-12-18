import "server-only";

import {
  createNotesService,
  type DocComment,
  type SharedDoc,
} from "@forge/core";
import { createClient } from "@supabase/supabase-js";

import { supabaseEnv } from "@/lib/supabase/config";

function createAnonNotesService() {
  const { url, key } = supabaseEnv();
  const client = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
  return createNotesService({ client });
}

export const sharedDocService = {
  async getSharedDoc(token: string): Promise<SharedDoc | null> {
    return createAnonNotesService().getSharedDoc(token);
  },

  async addSharedDocComment(
    token: string,
    input: { authorName: string; body: string },
  ): Promise<DocComment> {
    return createAnonNotesService().addSharedDocComment(token, input);
  },
};
