import Link from "next/link";
import { format } from "date-fns";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowRight01Icon } from "@hugeicons/core-free-icons";

import { sharedProjectDocPath } from "../utils/shared-project-doc-path";
import { DocMetaBadges } from "./doc-meta-badges";
import { SharedPageHeader } from "./shared-page-header";
import type { SharedProjectContext } from "./shared-project-nav";

export function SharedProjectView({ token, project }: SharedProjectContext) {
  const { name, docs } = project;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SharedPageHeader>Shared project</SharedPageHeader>

      <main className="mx-auto max-w-5xl px-6 py-8">
        <div className="mb-6 space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{name}</h1>
          <p className="text-sm text-muted-foreground">
            {docs.length === 0
              ? "There are no docs to review yet."
              : `${docs.length} ${docs.length === 1 ? "doc" : "docs"} to review. Open one to read it and leave comments.`}
          </p>
        </div>

        {docs.length > 0 ? (
          <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
            {docs.map((doc) => (
              <li key={doc.shareToken}>
                <Link
                  href={sharedProjectDocPath(token, doc.shareToken)}
                  className="flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-muted focus-visible:bg-muted"
                >
                  <span className="min-w-0 flex-1 space-y-1.5">
                    <span className="block text-sm font-medium">{doc.title}</span>
                    <span className="flex flex-wrap items-center gap-2">
                      <DocMetaBadges
                        kind={doc.kind}
                        status={doc.status}
                      />
                      <span className="text-xs text-muted-foreground">
                        Updated {format(new Date(doc.updatedAt), "MMM d, yyyy")}
                      </span>
                    </span>
                  </span>
                  <HugeiconsIcon
                    icon={ArrowRight01Icon}
                    strokeWidth={2}
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </main>
    </div>
  );
}
