"use client";

import { useMemo, useState } from "react";
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  pointerWithin,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";

import type { Post } from "../types";
import { getMonthGridDays, toMonth } from "../utils/dates";
import { CalendarDay } from "./calendar-day";
import { CalendarPost } from "./calendar-post";
import { PostsAgenda } from "./posts-agenda";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

interface PostsCalendarProps {
  posts: Post[];
  month: string;
  today: string;
  showAccount: boolean;
  onOpen: (post: Post) => void;
  onAdd: (date: string) => void;
  onMoveToDay: (post: Post, date: string) => void;
}

export function PostsCalendar({
  posts,
  month,
  today,
  showAccount,
  onOpen,
  onAdd,
  onMoveToDay,
}: PostsCalendarProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  // A long press starts the drag on touch screens, so a swipe still scrolls the page.
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } }),
  );

  const days = useMemo(
    () =>
      getMonthGridDays(month).map((date) => ({
        date,
        posts: posts.filter((post) => post.scheduledOn === date),
      })),
    [posts, month],
  );
  const agendaDays = days.filter((day) => day.posts.length > 0 && toMonth(day.date) === month);
  const activePost = posts.find((post) => post.id === activeId);

  function handleDragEnd({ active, over }: DragEndEvent) {
    setActiveId(null);
    const post = posts.find(({ id }) => id === active.id);
    if (!post || !over || over.id === post.scheduledOn) return;
    onMoveToDay(post, String(over.id));
  }

  return (
    <div className="@container">
      <div className="flex flex-col gap-4 @2xl:hidden">
        <PostsAgenda
          days={agendaDays}
          today={today}
          showAccount={showAccount}
          onOpen={onOpen}
        />
      </div>

      <DndContext
        id="posts-calendar-dnd"
        sensors={sensors}
        collisionDetection={pointerWithin}
        onDragStart={({ active }) => setActiveId(String(active.id))}
        onDragEnd={handleDragEnd}
        onDragCancel={() => setActiveId(null)}
      >
        <div className="hidden overflow-hidden rounded-xl border border-border @2xl:block">
          <div className="grid grid-cols-7 border-b border-border bg-muted/40">
            {WEEKDAYS.map((weekday) => (
              <div
                key={weekday}
                className="px-2 py-1.5 text-xs font-medium text-muted-foreground"
              >
                {weekday}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-px bg-border">
            {days.map((day) => (
              <CalendarDay
                key={day.date}
                date={day.date}
                posts={day.posts}
                isToday={day.date === today}
                isOutsideMonth={toMonth(day.date) !== month}
                showAccount={showAccount}
                onOpen={onOpen}
                onAdd={onAdd}
              />
            ))}
          </div>
        </div>

        <DragOverlay dropAnimation={null}>
          {activePost ? (
            <CalendarPost
              post={activePost}
              showAccount={showAccount}
              className="cursor-grabbing bg-card shadow-lg ring-1 ring-primary/20"
            />
          ) : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}
