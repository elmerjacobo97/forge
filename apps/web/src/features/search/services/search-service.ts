import "server-only";

import { createPostsService, DOC_KINDS } from "@forge/core";
import { z } from "zod";

import { COLUMNS } from "@/features/dev-board/types/board";
import { buildNoteSearchFilter } from "@/features/notes/utils/query-filters";
import { escapeLikePattern, quotePostgrestValue } from "@/lib/postgrest";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SEARCH_RESULTS_PER_GROUP } from "../config";
import type { WorkspaceSearchResults } from "../types";

const docRowSchema = z.object({
  id: z.string(),
  title: z.string(),
  kind: z.enum(DOC_KINDS),
  project_id: z.string().nullable(),
});

const ticketRowSchema = z.object({
  id: z.string(),
  title: z.string(),
  column_id: z.enum(COLUMNS),
  project_id: z.string(),
});

function buildTicketSearchFilter(query: string): string {
  const pattern = quotePostgrestValue(`%${escapeLikePattern(query)}%`);
  return `title.ilike.${pattern},description.ilike.${pattern}`;
}

export const searchService = {
  async search(query: string): Promise<WorkspaceSearchResults> {
    const supabase = await createSupabaseServerClient();
    const [docsResult, ticketsResult, posts] = await Promise.all([
      supabase
        .from("notes")
        .select("id,title,kind,project_id")
        .or(buildNoteSearchFilter(query))
        .order("updated_at", { ascending: false })
        .limit(SEARCH_RESULTS_PER_GROUP),
      supabase
        .from("dev_board_tickets")
        .select("id,title,column_id,project_id")
        .or(buildTicketSearchFilter(query))
        .order("last_moved_at", { ascending: false })
        .limit(SEARCH_RESULTS_PER_GROUP),
      createPostsService({ client: supabase }).list({
        q: query,
        limit: SEARCH_RESULTS_PER_GROUP,
        descending: true,
      }),
    ]);
    if (docsResult.error) throw new Error("Failed to search docs.");
    if (ticketsResult.error) throw new Error("Failed to search tickets.");

    return {
      docs: docRowSchema
        .array()
        .parse(docsResult.data)
        .map((row) => ({
          id: row.id,
          title: row.title,
          kind: row.kind,
          projectId: row.project_id,
        })),
      tickets: ticketRowSchema
        .array()
        .parse(ticketsResult.data)
        .map((row) => ({
          id: row.id,
          title: row.title,
          column: row.column_id,
          projectId: row.project_id,
        })),
      posts: posts.map(({ id, title, account, status, scheduledOn }) => ({
        id,
        title,
        account,
        status,
        scheduledOn,
      })),
    };
  },
};
