"use client";

import { RouteError, type RouteErrorBoundaryProps } from "@/components/layout/route-error";

export default function ProjectDocsError(props: RouteErrorBoundaryProps) {
  return (
    <RouteError
      {...props}
      title="Could not load project docs"
      description="The docs for this project could not be loaded. Try again."
    />
  );
}
