import { redirect } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { getCurrentUser } from "@/features/auth/server";
import { MonitorDetail } from "@/features/uptime-monitor/components/monitor-detail";
import { uptimeMonitorService } from "@/features/uptime-monitor/services/uptime-monitor-service";
import { LinkButton } from "@/components/link-button";

export default async function UptimeMonitorDetailPage({
  params,
}: PageProps<"/uptime-monitor/[monitorId]">) {
  const [{ monitorId }, user] = await Promise.all([params, getCurrentUser()]);
  if (!user) redirect("/login");

  const [monitors, initialDetail] = await Promise.all([
    uptimeMonitorService.listMonitors(user.id),
    uptimeMonitorService.getMonitorDetail(monitorId, "24h", user.id),
  ]);
  const monitor = monitors.find((item) => item.id === monitorId) ?? null;

  if (!monitor) {
    return (
      <div className="flex h-full flex-col gap-4">
        <LinkButton
          href="/uptime-monitor"
          size="sm"
          variant="outline"
          className="mb-3"
        >
          <HugeiconsIcon
            icon={ArrowLeft01Icon}
            strokeWidth={2}
            className="size-3.5"
          />
          Back to monitors
        </LinkButton>
        <Alert variant="destructive">
          <AlertTitle>Monitor not found</AlertTitle>
          <AlertDescription>
            It may have been deleted, or it belongs to another account.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <MonitorDetail
      monitor={monitor}
      initialDetail={initialDetail}
    />
  );
}
