import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Pie,
  PieChart,
  Rectangle,
  XAxis,
  YAxis,
} from "recharts";
import type { BarShapeProps } from "recharts";
import type { ReactNode } from "react";
import { format, parseISO } from "date-fns";
import { HugeiconsIcon } from "@hugeicons/react";
import { InboxIcon } from "@hugeicons/core-free-icons";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Empty, EmptyDescription, EmptyMedia, EmptyTitle } from "@/components/ui/empty";

import { WORK_LOG_KIND_LABELS, type WorkLogKind } from "@/features/work-log/types";
import type { AnalyticsSummary } from "../types/analytics";
import { COLUMN_LABELS, COLUMNS, PRIORITY_LABELS, type Priority } from "../types/board";
import { formatDuration } from "../utils/timer";

const PRIORITY_HEX: Record<Priority, string> = { low: "#0ea5e9", med: "#f59e0b", high: "#f43f5e" };

const throughputConfig = {
  completed: { label: "Completed", color: "var(--chart-1)" },
} satisfies ChartConfig;

const loggedTimeConfig = {
  durationMs: { label: "Dev (tickets)", color: "var(--chart-1)" },
  workLogMs: { label: "Work Log", color: "var(--chart-2)" },
} satisfies ChartConfig;

const workLogKindConfig = {
  durationMs: { label: "Work Log", color: "var(--chart-2)" },
} satisfies ChartConfig;

const statusConfig = Object.fromEntries(
  COLUMNS.map((column, index) => [
    column,
    { label: COLUMN_LABELS[column], color: `var(--chart-${(index % 5) + 1})` },
  ]),
) satisfies ChartConfig;

const priorityConfig = {
  low: { label: PRIORITY_LABELS.low, color: PRIORITY_HEX.low },
  med: { label: PRIORITY_LABELS.med, color: PRIORITY_HEX.med },
  high: { label: PRIORITY_LABELS.high, color: PRIORITY_HEX.high },
} satisfies ChartConfig;

function shortDate(value: string): string {
  return format(parseISO(value), "MMM d");
}

function minutesTick(value: number): string {
  return `${Math.round(value / 60_000)}m`;
}

function PriorityBarShape(props: BarShapeProps) {
  const fill = (props.payload as { fill?: string } | undefined)?.fill;
  return (
    <Rectangle
      {...props}
      fill={fill}
    />
  );
}

export function AnalyticsCharts({ summary }: { summary: AnalyticsSummary }) {
  const totalTickets = summary.status.reduce((total, item) => total + item.count, 0);
  const priorityIsEmpty = summary.priority.every((item) => item.durationMs === 0);
  const statusData = summary.status.map((item) => ({
    ...item,
    fill: `var(--color-${item.column})`,
  }));
  const priorityData = summary.priority.map((item) => ({
    ...item,
    fill: `var(--color-${item.priority})`,
  }));

  return (
    <section className="grid gap-4 xl:grid-cols-2">
      <ChartCard
        swatch="var(--chart-1)"
        title="Completed tickets"
        description="Throughput by day"
        isEmpty={summary.throughput.length === 0}
        emptyLabel="No tickets completed in this range yet."
      >
        <ChartContainer config={throughputConfig}>
          <BarChart
            data={summary.throughput}
            margin={{ left: 0, right: 8 }}
          >
            <CartesianGrid
              vertical={false}
              strokeDasharray="3 3"
            />
            <XAxis
              dataKey="date"
              tickFormatter={shortDate}
              tickLine={false}
              axisLine={false}
              tickMargin={8}
            />
            <YAxis
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              width={32}
              tickMargin={4}
            />
            <ChartTooltip
              cursor={{ fill: "var(--muted)" }}
              content={
                <ChartTooltipContent
                  indicator="dot"
                  labelFormatter={(value) => shortDate(String(value))}
                />
              }
            />
            <Bar
              dataKey="completed"
              fill="var(--color-completed)"
              radius={[6, 6, 0, 0]}
              maxBarSize={28}
            />
          </BarChart>
        </ChartContainer>
      </ChartCard>

      <ChartCard
        swatch="var(--chart-1)"
        title="Dev vs. Work Log"
        description="Daily ticket development time vs. project work logs"
        isEmpty={summary.loggedTime.length === 0}
        emptyLabel="No focus or work log time recorded in this range yet."
      >
        <ChartContainer config={loggedTimeConfig}>
          <AreaChart
            data={summary.loggedTime}
            margin={{ left: 0, right: 8 }}
          >
            <defs>
              <linearGradient
                id="fillLoggedTime"
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop
                  offset="5%"
                  stopColor="var(--color-durationMs)"
                  stopOpacity={0.35}
                />
                <stop
                  offset="95%"
                  stopColor="var(--color-durationMs)"
                  stopOpacity={0}
                />
              </linearGradient>
              <linearGradient
                id="fillWorkLogTime"
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop
                  offset="5%"
                  stopColor="var(--color-workLogMs)"
                  stopOpacity={0.35}
                />
                <stop
                  offset="95%"
                  stopColor="var(--color-workLogMs)"
                  stopOpacity={0}
                />
              </linearGradient>
            </defs>
            <CartesianGrid
              vertical={false}
              strokeDasharray="3 3"
            />
            <XAxis
              dataKey="date"
              tickFormatter={shortDate}
              tickLine={false}
              axisLine={false}
              tickMargin={8}
            />
            <YAxis
              tickFormatter={minutesTick}
              tickLine={false}
              axisLine={false}
              width={48}
              tickMargin={4}
            />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  indicator="line"
                  labelFormatter={(value) => shortDate(String(value))}
                  formatter={(value, name) => [
                    formatDuration(Number(value)),
                    name === "workLogMs" ? " Work Log" : " Dev (tickets)",
                  ]}
                />
              }
            />
            <Area
              type="monotone"
              dataKey="durationMs"
              stackId="time"
              stroke="var(--color-durationMs)"
              strokeWidth={2}
              fill="url(#fillLoggedTime)"
            />
            <Area
              type="monotone"
              dataKey="workLogMs"
              stackId="time"
              stroke="var(--color-workLogMs)"
              strokeWidth={2}
              fill="url(#fillWorkLogTime)"
            />
            <ChartLegend content={<ChartLegendContent />} />
          </AreaChart>
        </ChartContainer>
      </ChartCard>

      <ChartCard
        swatch="var(--chart-1)"
        title="Current status"
        description="Tickets by board column"
      >
        <div className="relative">
          <ChartContainer
            config={statusConfig}
            className="mx-auto aspect-square max-h-64"
          >
            <PieChart>
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    nameKey="column"
                    hideLabel
                  />
                }
              />
              <Pie
                data={statusData}
                dataKey="count"
                nameKey="column"
                innerRadius={55}
                outerRadius={85}
                stroke="var(--card)"
                strokeWidth={3}
              />
              <ChartLegend
                content={
                  <ChartLegendContent
                    nameKey="column"
                    className="flex-wrap gap-x-4 gap-y-1.5 [&>div]:shrink-0 [&>div]:whitespace-nowrap"
                  />
                }
              />
            </PieChart>
          </ChartContainer>
          <div className="pointer-events-none absolute inset-x-0 top-[38%] flex -translate-y-1/2 flex-col items-center">
            <span className="text-2xl font-semibold tabular-nums">{totalTickets}</span>
            <span className="text-xs text-muted-foreground">tickets</span>
          </div>
        </div>
      </ChartCard>

      <ChartCard
        swatch={PRIORITY_HEX.med}
        title="Time by priority"
        description="Logged time across ticket priorities"
        isEmpty={priorityIsEmpty}
        emptyLabel="No logged time to break down by priority yet."
      >
        <ChartContainer config={priorityConfig}>
          <BarChart
            data={priorityData}
            layout="vertical"
            margin={{ left: 0, right: 8 }}
          >
            <CartesianGrid
              horizontal={false}
              strokeDasharray="3 3"
            />
            <XAxis
              type="number"
              tickFormatter={minutesTick}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              type="category"
              dataKey="priority"
              tickFormatter={(value: Priority) => PRIORITY_LABELS[value]}
              tickLine={false}
              axisLine={false}
              width={72}
              tickMargin={4}
            />
            <ChartTooltip
              cursor={{ fill: "var(--muted)" }}
              content={
                <ChartTooltipContent
                  hideLabel
                  nameKey="priority"
                  formatter={(value, _name, item) => [
                    formatDuration(Number(value)),
                    ` ${PRIORITY_LABELS[item.payload.priority as Priority]}`,
                  ]}
                />
              }
            />
            <Bar
              dataKey="durationMs"
              radius={[0, 6, 6, 0]}
              maxBarSize={22}
              shape={PriorityBarShape}
            />
          </BarChart>
        </ChartContainer>
      </ChartCard>

      <ChartCard
        swatch="var(--chart-2)"
        title="Work Log by kind"
        description="Project off-ticket time broken down by activity kind"
        isEmpty={summary.workLogMs === 0}
        emptyLabel="No project work logs with duration in this range yet."
      >
        <ChartContainer config={workLogKindConfig}>
          <BarChart
            data={summary.workLogByKind}
            layout="vertical"
            margin={{ left: 0, right: 8 }}
          >
            <CartesianGrid
              horizontal={false}
              strokeDasharray="3 3"
            />
            <XAxis
              type="number"
              tickFormatter={minutesTick}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              type="category"
              dataKey="kind"
              tickFormatter={(value: WorkLogKind) => WORK_LOG_KIND_LABELS[value]}
              tickLine={false}
              axisLine={false}
              width={80}
              tickMargin={4}
            />
            <ChartTooltip
              cursor={{ fill: "var(--muted)" }}
              content={
                <ChartTooltipContent
                  hideLabel
                  formatter={(value, _name, item) => [
                    formatDuration(Number(value)),
                    ` ${WORK_LOG_KIND_LABELS[item.payload.kind as WorkLogKind]} (${item.payload.count})`,
                  ]}
                />
              }
            />
            <Bar
              dataKey="durationMs"
              fill="var(--color-durationMs)"
              radius={[0, 6, 6, 0]}
              maxBarSize={22}
            />
          </BarChart>
        </ChartContainer>
      </ChartCard>
    </section>
  );
}

function ChartCard({
  title,
  description,
  swatch,
  isEmpty,
  emptyLabel,
  children,
}: {
  title: string;
  description: string;
  swatch: string;
  isEmpty?: boolean;
  emptyLabel?: string;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <span
            aria-hidden
            className="size-2 shrink-0 "
            style={{ backgroundColor: swatch }}
          />
          {title}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {isEmpty ? (
          <Empty className="h-65">
            <EmptyMedia variant="icon">
              <HugeiconsIcon
                icon={InboxIcon}
                strokeWidth={2}
                className="size-4"
              />
            </EmptyMedia>
            <EmptyTitle>Nothing here yet</EmptyTitle>
            <EmptyDescription>{emptyLabel}</EmptyDescription>
          </Empty>
        ) : (
          children
        )}
      </CardContent>
    </Card>
  );
}
