import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowDown01Icon } from "@hugeicons/core-free-icons";

import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { Post } from "../types";
import { formatDay } from "../utils/dates";
import { CalendarPost } from "./calendar-post";

interface AgendaDay {
  date: string;
  posts: Post[];
}

interface PostsAgendaProps {
  days: AgendaDay[];
  today: string;
  showAccount: boolean;
  onOpen: (post: Post) => void;
}

function AgendaDays({ days, today, showAccount, onOpen }: PostsAgendaProps) {
  return days.map(({ date, posts }) => (
    <section
      key={date}
      className="flex flex-col gap-1.5"
    >
      <h2 className="text-xs font-semibold text-muted-foreground">
        {date === today ? `Today · ${formatDay(date)}` : formatDay(date)}
      </h2>
      {posts.map((post) => (
        <CalendarPost
          key={post.id}
          post={post}
          showAccount={showAccount}
          className="px-3 py-2 text-sm"
          onClick={() => onOpen(post)}
        />
      ))}
    </section>
  ));
}

/** The month as a list of days, for screens too narrow for seven columns. */
export function PostsAgenda(props: PostsAgendaProps) {
  const { days, today } = props;
  const pastDays = days.filter(({ date }) => date < today);
  const nextDays = days.filter(({ date }) => date >= today);

  // In a past month there is nothing next, so its days are the content.
  if (nextDays.length === 0) return <AgendaDays {...props} />;

  return (
    <>
      {pastDays.length > 0 ? (
        <Collapsible className="flex flex-col gap-4">
          <CollapsibleTrigger
            render={
              <Button
                size="sm"
                variant="outline"
                className="group w-full justify-between"
              />
            }
          >
            Earlier this month ({pastDays.reduce((total, day) => total + day.posts.length, 0)})
            <HugeiconsIcon
              icon={ArrowDown01Icon}
              strokeWidth={2}
              className="transition-transform group-data-panel-open:rotate-180"
            />
          </CollapsibleTrigger>
          <CollapsibleContent className="flex flex-col gap-4">
            <AgendaDays
              {...props}
              days={pastDays}
            />
          </CollapsibleContent>
        </Collapsible>
      ) : null}
      <AgendaDays
        {...props}
        days={nextDays}
      />
    </>
  );
}
