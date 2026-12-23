import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { PostStatus } from "../types";
import { POST_STATUS_DOT, POST_STATUS_LABELS } from "../utils/post-meta";

export function PostStatusDot({ status }: { status: PostStatus }) {
  return (
    <span
      aria-hidden
      className={cn("size-2 shrink-0 rounded-full", POST_STATUS_DOT[status])}
    />
  );
}

export function PostStatusBadge({ status }: { status: PostStatus }) {
  return (
    <Badge variant="outline">
      <PostStatusDot status={status} />
      {POST_STATUS_LABELS[status]}
    </Badge>
  );
}
