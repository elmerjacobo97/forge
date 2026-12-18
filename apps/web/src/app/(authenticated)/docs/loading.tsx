import { RouteLoading } from "@/components/layout/route-loading";
import { Skeleton } from "@/components/ui/skeleton";

const items = ["first", "second", "third", "fourth", "fifth"];

export default function DocsLoading() {
  return (
    <RouteLoading label="docs">
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-6 w-20" />
          <Skeleton className="h-3 w-72 max-w-full" />
        </div>
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-[280px_1fr]">
          <div className="flex flex-col gap-2 rounded-xl border border-border p-3">
            <Skeleton className="h-9 w-full" />
            <div className="flex gap-2">
              <Skeleton className="h-8 flex-1" />
              <Skeleton className="h-8 flex-1" />
            </div>
            <div className="mt-2 flex flex-col gap-2">
              {items.map((item) => (
                <Skeleton
                  key={item}
                  className="h-12 w-full rounded-lg"
                />
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-3 rounded-xl border border-border p-6">
            <Skeleton className="h-7 w-1/2" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        </div>
      </div>
    </RouteLoading>
  );
}
