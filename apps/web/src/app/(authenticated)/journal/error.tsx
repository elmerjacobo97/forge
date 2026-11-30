"use client";

import { RouteError, type RouteErrorBoundaryProps } from "@/components/layout/route-error";

export default function JournalError(props: RouteErrorBoundaryProps) {
  return (
    <RouteError
      {...props}
      title="Could not load journal"
      description="Your journal could not be loaded. Try again."
    />
  );
}
