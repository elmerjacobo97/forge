import { postForgeUrl } from "@forge/core";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Calendar03Icon,
  Copy01Icon,
  Delete02Icon,
  Idea01Icon,
  Link01Icon,
  PencilEdit01Icon,
} from "@hugeicons/core-free-icons";

import { ActionsMenuTrigger } from "@/components/actions-menu-trigger";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { useCopyWithToast } from "../hooks/use-copy-with-toast";
import type { Post } from "../types";

export interface PostMenuHandlers {
  onEdit: (post: Post) => void;
  onDelete: (post: Post) => void;
  onSetScheduled: (post: Post, isScheduled: boolean) => void;
}

interface PostMenuProps extends PostMenuHandlers {
  post: Post;
  className?: string;
}

export function PostMenu({ post, className, onEdit, onDelete, onSetScheduled }: PostMenuProps) {
  const { copyWithToast } = useCopyWithToast();

  return (
    <DropdownMenu>
      <ActionsMenuTrigger
        label="Post actions"
        className={className}
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => event.stopPropagation()}
      />
      <DropdownMenuContent
        align="end"
        className="w-48"
      >
        <DropdownMenuItem onClick={() => onEdit(post)}>
          <HugeiconsIcon
            icon={PencilEdit01Icon}
            strokeWidth={2}
          />
          Edit
        </DropdownMenuItem>
        {post.caption ? (
          <DropdownMenuItem onClick={() => void copyWithToast("Description", post.caption ?? "")}>
            <HugeiconsIcon
              icon={Copy01Icon}
              strokeWidth={2}
            />
            Copy description
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem onClick={() => void copyWithToast("Link", postForgeUrl(post))}>
          <HugeiconsIcon
            icon={Link01Icon}
            strokeWidth={2}
          />
          Copy link
        </DropdownMenuItem>
        {post.status === "published" ? null : (
          <DropdownMenuItem onClick={() => onSetScheduled(post, !post.isScheduled)}>
            <HugeiconsIcon
              icon={post.isScheduled ? Idea01Icon : Calendar03Icon}
              strokeWidth={2}
            />
            {post.isScheduled ? "Move to Idea" : "Move to Scheduled"}
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onClick={() => onDelete(post)}
        >
          <HugeiconsIcon
            icon={Delete02Icon}
            strokeWidth={2}
          />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
