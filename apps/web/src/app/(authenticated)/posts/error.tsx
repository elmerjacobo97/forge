"use client";

import { RouteError, type RouteErrorBoundaryProps } from "@/components/layout/route-error";

export default function PostsError(props: RouteErrorBoundaryProps) {
  return (
    <RouteError
      {...props}
      title="Could not load posts"
      description="Your content calendar could not be loaded. Try again."
    />
  );
}
