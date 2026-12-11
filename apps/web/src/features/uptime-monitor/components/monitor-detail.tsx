"use client";

import { useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { format } from "date-fns";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft01Icon, HistoryIcon, ShieldAlertIcon } from "@hugeicons/core-free-icons";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useMonitorDetail } from "../hooks/use-monitor-detail";
import type { LatencyRange, MonitorDetailData, UptimeMonitor } from "../types";
import { formatIncidentDuration, formatLatency, formatUptimePercentage } from "../utils/stats";
import { MonitorStatusBadge } from "./monitor-status-badge";
import { UptimeBarStrip } from "./uptime-bar-strip";
import { LinkButton } from "@/components/link-button";

const LatencyChart = dynamic(() => import("./latency-chart").then((mod) => mod.LatencyChart), {
  ssr: false,
  loading: () => <Skeleton className="h-50 w-full" />,
});

type MonitorDetailProps = {
  monitor: UptimeMonitor;
  initialDetail: MonitorDetailData;
};

function BackToMonitorsButton() {
  return (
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
  );
}

export function MonitorDetail({ monitor, initialDetail }: MonitorDetailProps) {
  const [range, setRange] = useState<LatencyRange>("24h");
  const {
    data: detail,
    error,
    isLoading,
  } = useMonitorDetail(monitor.id, range, initialDetail, monitor.intervalMinutes);

  const checks = detail?.checks ?? [];
  const incidents = detail?.incidents ?? [];

  if (error) {
    return (
      <div className="flex h-full flex-col gap-4">
        <BackToMonitorsButton />
        <Alert variant="destructive">
          <AlertTitle>Could not load monitor data</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col gap-4">
      <div className="flex min-w-0 flex-col gap-3">
        <BackToMonitorsButton />
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <h2 className="text-sm font-medium">{monitor.name}</h2>
          <MonitorStatusBadge status={monitor.status} />
          {!monitor.enabled ? (
            <Badge
              className="rounded-md"
              variant="secondary"
            >
              Paused
            </Badge>
          ) : null}
          <a
            href={monitor.url}
            target="_blank"
            rel="noreferrer"
            className="min-w-0 truncate text-xs text-muted-foreground hover:text-foreground hover:underline"
          >
            {monitor.url}
          </a>
        </div>

        <div className="flex flex-wrap gap-4 text-xs">
          <StatChip
            label="24h"
            value={detail?.stats.uptime24h ?? null}
            loading={isLoading}
          />
          <StatChip
            label="7d"
            value={detail?.stats.uptime7d ?? null}
            loading={isLoading}
          />
          <StatChip
            label="30d"
            value={detail?.stats.uptime30d ?? null}
            loading={isLoading}
          />
        </div>
      </div>

      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <LatencyChart
          buckets={detail?.latencyBuckets ?? []}
          range={range}
          onRangeChange={setRange}
          loading={isLoading}
        />
        <UptimeBarStrip
          days={detail?.dailyUptime ?? []}
          loading={isLoading}
        />
      </div>

      <div className="grid min-h-0 min-w-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="flex min-h-0 flex-col gap-1.5">
          <span className="text-xs font-medium text-muted-foreground">Check history</span>
          <div className="min-h-0 flex-1 overflow-y-auto rounded-xl border border-input/60">
            {isLoading ? (
              <SkeletonRows count={3} />
            ) : checks.length === 0 ? (
              <EmptyState
                icon={HistoryIcon}
                title="No checks yet"
                description={<>The first check runs on the monitor&apos;s schedule.</>}
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Status</TableHead>
                    <TableHead>Latency</TableHead>
                    <TableHead>Error</TableHead>
                    <TableHead>Time</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {checks.map((check) => (
                    <TableRow key={check.id}>
                      <TableCell>
                        <span
                          className={
                            check.ok
                              ? "inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400"
                              : "inline-flex items-center gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
                          }
                        >
                          {check.statusCode ?? "—"}
                        </span>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatLatency(check.latencyMs)}
                      </TableCell>
                      <TableCell className="max-w-48 truncate text-xs text-muted-foreground">
                        {check.error ?? "—"}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {format(new Date(check.checkedAt), "MMM d, HH:mm:ss")}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </div>

        <div className="flex min-h-0 flex-col gap-1.5">
          <span className="text-xs font-medium text-muted-foreground">Recent incidents</span>
          <div className="min-h-0 flex-1 overflow-y-auto rounded-xl border border-input/60">
            {isLoading ? (
              <SkeletonRows count={2} />
            ) : incidents.length === 0 ? (
              <EmptyState
                icon={ShieldAlertIcon}
                title="No incidents"
                description={<>This monitor hasn&apos;t gone down yet.</>}
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Started</TableHead>
                    <TableHead>Duration</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {incidents.map((incident) => (
                    <TableRow key={incident.id}>
                      <TableCell className="text-xs text-muted-foreground">
                        {format(new Date(incident.startedAt), "MMM d, HH:mm:ss")}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {incident.endedAt ? (
                          formatIncidentDuration(incident.startedAt, incident.endedAt)
                        ) : (
                          <Badge
                            className="rounded-md"
                            variant="destructive"
                          >
                            Ongoing
                          </Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatChip({
  label,
  value,
  loading,
}: {
  label: string;
  value: number | null;
  loading: boolean;
}) {
  return (
    <div className="flex items-baseline gap-1.5 rounded-md border border-input/60 px-2.5 py-1.5">
      <span className="text-muted-foreground">{label}</span>
      {loading ? (
        <Skeleton className="h-4 w-10" />
      ) : (
        <span className="font-medium tabular-nums">{formatUptimePercentage(value)}</span>
      )}
    </div>
  );
}

function SkeletonRows({ count }: { count: number }) {
  return (
    <div className="flex flex-col gap-2 p-2">
      {Array.from({ length: count }, (_, index) => (
        <Skeleton
          key={index}
          className="h-8 w-full"
        />
      ))}
    </div>
  );
}

function EmptyState({
  icon,
  title,
  description,
}: {
  icon: typeof HistoryIcon;
  title: string;
  description: ReactNode;
}) {
  return (
    <Empty className="h-full border-0">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <HugeiconsIcon
            icon={icon}
            strokeWidth={2}
          />
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription className="text-xs">{description}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
