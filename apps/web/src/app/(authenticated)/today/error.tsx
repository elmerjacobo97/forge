"use client";

import { RouteError, type RouteErrorBoundaryProps } from "@/components/layout/route-error";

export default function TodayError(props: RouteErrorBoundaryProps) {
  return (
    <RouteError
      {...props}
      title="Could not load Today"
      description="Your daily workspace summary could not be loaded. Try again."
    />
  );
}
