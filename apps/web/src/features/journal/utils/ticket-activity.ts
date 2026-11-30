export function ticketActivitySummary(eventCount: number, commentCount: number): string {
  const parts: string[] = [];
  if (eventCount > 0) parts.push(`${eventCount} ${eventCount === 1 ? "move" : "moves"}`);
  if (commentCount > 0) {
    parts.push(`${commentCount} ${commentCount === 1 ? "comment" : "comments"}`);
  }
  return parts.join(" · ");
}
