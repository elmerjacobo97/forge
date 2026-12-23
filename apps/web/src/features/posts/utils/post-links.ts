import type { Post } from "../types";
import { toMonth } from "./dates";

/** Opens the post over the month it belongs to, or over the board when it has no date. */
export function postHref({ id, scheduledOn }: Pick<Post, "id" | "scheduledOn">): string {
  const params = new URLSearchParams(
    scheduledOn ? { month: toMonth(scheduledOn) } : { view: "board" },
  );
  params.set("post", id);
  return `/posts?${params}`;
}
