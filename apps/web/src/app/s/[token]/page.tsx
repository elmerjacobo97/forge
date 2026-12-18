import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { shareTokenSchema } from "@forge/core";

import { SharedDocView } from "@/features/notes/components/shared-doc-view";
import { sharedDocService } from "@/features/notes/services/shared-doc-service";

export const metadata: Metadata = {
  title: "Shared Doc · Forge",
  robots: { index: false, follow: false },
};

export default async function SharedDocPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const parsedToken = shareTokenSchema.safeParse(token);
  if (!parsedToken.success) notFound();

  const doc = await sharedDocService.getSharedDoc(parsedToken.data);
  if (!doc) notFound();

  return (
    <SharedDocView
      doc={doc}
      token={parsedToken.data}
    />
  );
}
