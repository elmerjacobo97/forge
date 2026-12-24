import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { shareTokenSchema } from "@forge/core";

import { SharedDocView } from "@/features/notes/components/shared-doc-view";
import { sharedDocService } from "@/features/notes/services/shared-doc-service";

export const metadata: Metadata = {
  title: "Shared doc",
  robots: { index: false, follow: false },
};

export default async function SharedProjectDocPage({
  params,
}: {
  params: Promise<{ token: string; docToken: string }>;
}) {
  const { token, docToken } = await params;
  const parsedToken = shareTokenSchema.safeParse(token);
  const parsedDocToken = shareTokenSchema.safeParse(docToken);
  if (!parsedToken.success || !parsedDocToken.success) notFound();

  const [project, doc] = await Promise.all([
    sharedDocService.getSharedProject(parsedToken.data),
    sharedDocService.getSharedDoc(parsedDocToken.data),
  ]);
  const isListed = project?.docs.some((item) => item.shareToken === parsedDocToken.data);
  if (!project || !doc || !isListed) notFound();

  return (
    <SharedDocView
      doc={doc}
      token={parsedDocToken.data}
      projectContext={{ token: parsedToken.data, project }}
    />
  );
}
