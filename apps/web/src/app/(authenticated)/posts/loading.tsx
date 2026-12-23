import { RouteLoading } from "@/components/layout/route-loading";
import { Skeleton } from "@/components/ui/skeleton";

export default function PostsLoading() {
  return (
    <RouteLoading label="posts">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-6 w-20" />
          <Skeleton className="h-3 w-56" />
        </div>
        <Skeleton className="h-8 w-64" />
      </div>
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-8 w-36" />
      </div>
      <Skeleton className="min-h-96 flex-1 rounded-xl" />
    </RouteLoading>
  );
}
