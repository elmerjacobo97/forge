import Link from "next/link";
import { sharedProjectPath, type SharedDoc } from "@forge/core";
import { format } from "date-fns";

import { BackLink } from "@/components/back-link";
import { Badge } from "@/components/ui/badge";
import { getCommentSection } from "../utils/comment-section";
import { extractHeadings } from "../utils/extract-headings";
import { DocCommentItem } from "./doc-comment-item";
import { DocMarkdown } from "./doc-markdown";
import { DocMetaBadges } from "./doc-meta-badges";
import { DocPublicCommentForm } from "./doc-public-comment-form";
import { DocSectionComments } from "./doc-section-comments";
import { DocToc } from "./doc-toc";
import { SharedPageHeader } from "./shared-page-header";
import { SharedProjectNav, type SharedProjectContext } from "./shared-project-nav";

interface SharedDocViewProps {
  doc: SharedDoc;
  token: string;
  /** Set when the reader came from the project link. */
  projectContext?: SharedProjectContext;
}

export function SharedDocView({ doc, token, projectContext }: SharedDocViewProps) {
  const headings = extractHeadings(doc.content);

  function renderSectionAction(sectionId: string) {
    const heading = headings.find(({ id }) => id === sectionId);
    if (!heading) return null;

    return (
      <DocSectionComments
        token={token}
        section={{ id: heading.id, title: heading.text }}
        comments={doc.comments.filter((comment) => comment.sectionId === sectionId)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SharedPageHeader aside={`Updated ${format(new Date(doc.updatedAt), "MMM d, yyyy")}`}>
        {projectContext ? (
          <Link
            href={sharedProjectPath(projectContext.token)}
            className="truncate underline-offset-4 hover:text-foreground hover:underline"
          >
            {projectContext.project.name}
          </Link>
        ) : (
          "Shared document"
        )}
      </SharedPageHeader>

      <main className="mx-auto max-w-5xl px-6 py-8">
        <div className="mb-8 space-y-3 border-b border-border pb-6">
          <div className="flex flex-wrap items-center gap-2">
            <DocMetaBadges
              kind={doc.kind}
              status={doc.status}
              projectName={projectContext ? null : doc.projectName}
            />
          </div>

          <div className="flex items-start gap-3">
            {projectContext ? (
              <BackLink
                href={sharedProjectPath(projectContext.token)}
                label={`Back to ${projectContext.project.name}`}
              />
            ) : null}
            <h1 className="min-w-0 text-2xl font-semibold tracking-tight sm:text-3xl">
              {doc.title}
            </h1>
          </div>

          {doc.tags.length > 0 ? (
            <p className="font-mono text-xs text-muted-foreground">
              {doc.tags.map((tag) => `#${tag}`).join(" ")}
            </p>
          ) : null}
        </div>

        <div className="flex gap-10">
          <div className="min-w-0 max-w-3xl flex-1">
            <DocMarkdown
              content={doc.content}
              renderSectionAction={doc.commentsEnabled ? renderSectionAction : undefined}
            />

            {doc.commentsEnabled ? (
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
                        section={getCommentSection(comment, headings)}
                        size="comfortable"
                      />
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    No comments yet. Use the button next to a heading, or leave general feedback
                    below.
                  </p>
                )}

                <DocPublicCommentForm token={token} />
              </section>
            ) : null}

            {projectContext ? (
              <SharedProjectNav
                token={projectContext.token}
                project={projectContext.project}
                currentDocToken={token}
              />
            ) : null}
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
