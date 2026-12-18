import type { SharedDoc } from "@forge/core";
import { format } from "date-fns";

import { Badge } from "@/components/ui/badge";
import { extractHeadings } from "../utils/extract-headings";
import { DocCommentItem } from "./doc-comment-item";
import { DocMarkdown } from "./doc-markdown";
import { DocMetaBadges } from "./doc-meta-badges";
import { DocPublicCommentForm } from "./doc-public-comment-form";
import { DocToc } from "./doc-toc";

interface SharedDocViewProps {
  doc: SharedDoc;
  token: string;
}

export function SharedDocView({ doc, token }: SharedDocViewProps) {
  const headings = extractHeadings(doc.content);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card/60">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-6 py-4">
          <div className="flex items-center gap-2">
            <span className="font-pixel text-sm tracking-tight">Forge</span>
            <span className="text-xs text-muted-foreground">/ Shared document</span>
          </div>
          <span className="text-xs text-muted-foreground">
            Updated {format(new Date(doc.updatedAt), "MMM d, yyyy")}
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-8">
        <div className="mb-8 space-y-3 border-b border-border pb-6">
          <div className="flex flex-wrap items-center gap-2">
            <DocMetaBadges
              kind={doc.kind}
              status={doc.status}
              projectName={doc.projectName}
            />
          </div>

          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{doc.title}</h1>

          {doc.tags.length > 0 ? (
            <p className="font-mono text-xs text-muted-foreground">
              {doc.tags.map((tag) => `#${tag}`).join(" ")}
            </p>
          ) : null}
        </div>

        <div className="flex gap-10">
          <div className="min-w-0 max-w-3xl flex-1">
            <DocMarkdown content={doc.content} />

            <section
              aria-label="Comments"
              className="mt-12 space-y-4 border-t border-border pt-8"
            >
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold">Comments</h2>
                <Badge
                  variant="secondary"
                  className="h-5 px-2 font-mono text-xs"
                >
                  {doc.comments.length}
                </Badge>
              </div>

              {doc.comments.length > 0 ? (
                <ul className="space-y-3">
                  {doc.comments.map((comment) => (
                    <DocCommentItem
                      key={comment.id}
                      comment={comment}
                      size="comfortable"
                    />
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted-foreground">
                  No comments yet. Leave your feedback below.
                </p>
              )}

              <DocPublicCommentForm token={token} />
            </section>
          </div>

          {headings.length > 0 ? (
            <aside className="hidden lg:block">
              <div className="sticky top-8">
                <DocToc headings={headings} />
              </div>
            </aside>
          ) : null}
        </div>
      </main>
    </div>
  );
}
