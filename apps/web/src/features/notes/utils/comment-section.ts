import type { DocComment } from "../types";
import type { TocHeading } from "./extract-headings";

export interface CommentSection {
  title: string;
  /** Null when the heading was renamed or removed after the comment. */
  href: string | null;
}

export function getCommentSection(
  comment: Pick<DocComment, "sectionId" | "sectionTitle">,
  headings: TocHeading[],
): CommentSection | null {
  if (!comment.sectionId || !comment.sectionTitle) return null;

  const isInDoc = headings.some((heading) => heading.id === comment.sectionId);
  return { title: comment.sectionTitle, href: isInDoc ? `#${comment.sectionId}` : null };
}
