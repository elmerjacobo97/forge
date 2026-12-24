import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { shareTokenSchema } from "@forge/core";

import { SharedProjectView } from "@/features/notes/components/shared-project-view";
import { sharedDocService } from "@/features/notes/services/shared-doc-service";

export const metadata: Metadata = {
  title: "Shared project",
  robots: { index: false, follow: false },
};

export default async function SharedProjectPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const parsedToken = shareTokenSchema.safeParse(token);
  if (!parsedToken.success) notFound();

  const project = await sharedDocService.getSharedProject(parsedToken.data);
  if (!project) notFound();

  return (
    <SharedProjectView
      token={parsedToken.data}
      project={project}
    />
  );
}
