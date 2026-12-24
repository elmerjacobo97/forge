import Link from "next/link";
import type { SharedProject, SharedProjectDoc } from "@forge/core";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft01Icon, ArrowRight01Icon } from "@hugeicons/core-free-icons";

import { cn } from "@/lib/utils";
import { sharedProjectDocPath } from "../utils/shared-project-doc-path";

export interface SharedProjectContext {
  token: string;
  project: SharedProject;
}

function AdjacentDocLink({
  doc,
  projectToken,
  direction,
}: {
  doc: SharedProjectDoc;
  projectToken: string;
  direction: "previous" | "next";
}) {
  const isNext = direction === "next";
  return (
    <Link
      href={sharedProjectDocPath(projectToken, doc.shareToken)}
      className={cn(
        "flex min-w-0 items-center gap-3 rounded-xl border border-border bg-card p-4 transition-colors hover:bg-muted",
        isNext && "flex-row-reverse text-right sm:col-start-2",
      )}
    >
      <HugeiconsIcon
        icon={isNext ? ArrowRight01Icon : ArrowLeft01Icon}
        strokeWidth={2}
        className="size-4 shrink-0 text-muted-foreground"
      />
      <span className="min-w-0 flex-1">
        <span className="block text-xs text-muted-foreground">{isNext ? "Next" : "Previous"}</span>
        <span className="line-clamp-2 text-sm font-medium">{doc.title}</span>
      </span>
    </Link>
  );
}

/** Previous and next docs, in the same order as the project page. */
export function SharedProjectNav({
  token,
  project,
  currentDocToken,
}: SharedProjectContext & { currentDocToken: string }) {
  const currentIndex = project.docs.findIndex((doc) => doc.shareToken === currentDocToken);
  const previous = project.docs[currentIndex - 1];
  const next = project.docs[currentIndex + 1];
  if (!previous && !next) return null;

  return (
    <nav
      aria-label="Project docs"
      className="mt-12 grid gap-3 sm:grid-cols-2"
    >
      {previous ? (
        <AdjacentDocLink
          doc={previous}
          projectToken={token}
          direction="previous"
        />
      ) : null}
      {next ? (
        <AdjacentDocLink
          doc={next}
          projectToken={token}
          direction="next"
        />
      ) : null}
    </nav>
  );
}
