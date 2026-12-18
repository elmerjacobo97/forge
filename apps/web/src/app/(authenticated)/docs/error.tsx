"use client";

import { RouteError, type RouteErrorBoundaryProps } from "@/components/layout/route-error";

export default function DocsError(props: RouteErrorBoundaryProps) {
  return (
    <RouteError
      {...props}
      title="Could not load docs"
      description="Your docs could not be loaded. Try again."
    />
  );
}
