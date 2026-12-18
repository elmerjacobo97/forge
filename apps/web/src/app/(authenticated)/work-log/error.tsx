"use client";

import { RouteError, type RouteErrorBoundaryProps } from "@/components/layout/route-error";

export default function WorkLogError(props: RouteErrorBoundaryProps) {
  return (
    <RouteError
      {...props}
      title="Could not load work log"
      description="Your work log entries could not be loaded. Try again."
    />
  );
}
