import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AuthenticatedShell } from "@/components/layout/authenticated-shell";
import { getCurrentUser } from "@/features/auth/server";
import { projectsService } from "@/features/dev-board/services/projects-service";
import { notificationsService } from "@/features/notifications/services/notifications-service";
import { appVersion } from "@/lib/app-version";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

async function AuthenticatedContent({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const [projects, initialNotifications] = await Promise.all([
    projectsService.listProjects().catch(() => []),
    notificationsService.fetchInitialData().catch(() => ({ notifications: [], unreadCount: 0 })),
  ]);
  return (
    <AuthenticatedShell
      user={user}
      version={appVersion}
      projects={[...projects].sort((a, b) => a.name.localeCompare(b.name))}
      initialNotifications={initialNotifications}
    >
      {children}
    </AuthenticatedShell>
  );
}

export default function AuthenticatedLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-background" />}>
      <AuthenticatedContent>{children}</AuthenticatedContent>
    </Suspense>
  );
}
