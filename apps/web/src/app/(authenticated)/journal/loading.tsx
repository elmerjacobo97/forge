import { RouteLoading } from "@/components/layout/route-loading";
import { Skeleton } from "@/components/ui/skeleton";

const days = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

export default function JournalLoading() {
  return (
    <RouteLoading label="journal">
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-6 w-24" />
          <Skeleton className="h-3 w-72 max-w-full" />
        </div>
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-8 w-36" />
        </div>
        <div className="min-h-0 flex-1 space-y-5 overflow-hidden">
          {days.map((day) => (
            <div
              key={day}
              className="space-y-1.5"
            >
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-10 w-full" />
            </div>
          ))}
        </div>
      </div>
    </RouteLoading>
  );
}
