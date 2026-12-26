import { Suspense } from "react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { AuthenticatedShell } from "@/components/layout/authenticated-shell";
import { getCurrentUser } from "@/features/auth/server";
import { projectsService } from "@/features/dev-board/services/projects-service";
import { notificationsService } from "@/features/notifications/services/notifications-service";
import { appVersion } from "@/lib/app-version";

/** Written by `SidebarProvider` in `components/ui/sidebar.tsx`, a client module. */
const SIDEBAR_COOKIE_NAME = "sidebar_state";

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
  const [projects, initialNotifications, cookieStore] = await Promise.all([
    projectsService.listProjects().catch(() => []),
    notificationsService.fetchInitialData().catch(() => ({ notifications: [], unreadCount: 0 })),
    cookies(),
  ]);
  return (
    <AuthenticatedShell
      user={user}
      version={appVersion}
      projects={[...projects].sort((a, b) => a.name.localeCompare(b.name))}
      initialNotifications={initialNotifications}
      isSidebarOpen={cookieStore.get(SIDEBAR_COOKIE_NAME)?.value !== "false"}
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
