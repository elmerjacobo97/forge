import type { ColumnId } from "@/features/dev-board/types/board";
import type { DocKind } from "@/features/notes/types";

export interface DocSearchResult {
  id: string;
  title: string;
  kind: DocKind;
  projectId: string | null;
}

export interface TicketSearchResult {
  id: string;
  title: string;
  column: ColumnId;
  projectId: string;
}

export interface WorkspaceSearchResults {
  docs: DocSearchResult[];
  tickets: TicketSearchResult[];
}
