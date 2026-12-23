import { useDroppable } from "@dnd-kit/core";
import { HugeiconsIcon } from "@hugeicons/react";
import { PlusSignIcon } from "@hugeicons/core-free-icons";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Post } from "../types";
import { formatDay } from "../utils/dates";
import { DraggableCalendarPost } from "./calendar-post";

interface CalendarDayProps {
  date: string;
  posts: Post[];
  isToday: boolean;
  isOutsideMonth: boolean;
  showAccount: boolean;
  onOpen: (post: Post) => void;
  onAdd: (date: string) => void;
}

export function CalendarDay({
  date,
  posts,
  isToday,
  isOutsideMonth,
  showAccount,
  onOpen,
  onAdd,
}: CalendarDayProps) {
  const { setNodeRef, isOver } = useDroppable({ id: date });

  return (
    <div
      ref={setNodeRef}
      role="group"
      aria-label={formatDay(date)}
      className={cn(
        "group flex min-h-28 min-w-0 flex-col gap-1 bg-background p-1.5 transition-colors",
        isOutsideMonth && "bg-muted/30",
        isOver && "bg-muted",
      )}
    >
      <div className="flex h-6 items-center justify-between">
        <span
          aria-current={isToday ? "date" : undefined}
          className={cn(
            "flex size-6 items-center justify-center rounded-md text-xs tabular-nums",
            isOutsideMonth && "text-muted-foreground",
            isToday && "bg-primary font-semibold text-primary-foreground",
          )}
        >
          {Number(date.slice(8))}
        </span>
        <Button
          size="icon-xs"
          variant="ghost"
          aria-label={`New post on ${formatDay(date)}`}
          className="text-muted-foreground opacity-0 group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100"
          onClick={() => onAdd(date)}
        >
          <HugeiconsIcon
            icon={PlusSignIcon}
            strokeWidth={2}
          />
        </Button>
      </div>
      {posts.map((post) => (
        <DraggableCalendarPost
          key={post.id}
          post={post}
          showAccount={showAccount}
          onOpen={onOpen}
        />
      ))}
    </div>
  );
}
