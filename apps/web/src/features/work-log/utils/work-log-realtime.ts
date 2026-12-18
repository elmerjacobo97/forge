import { z } from "zod";

import type { WorkLog } from "../types";
import { toWorkLog, workLogRowSchema } from "./work-log-row";

export const WORK_LOG_EVENT = "work-log:entry";

export type WorkLogChangeAction = "insert" | "update" | "delete";

export interface WorkLogChange {
  action: WorkLogChangeAction;
  workLog: WorkLog;
}

const workLogChangeSchema = z.object({
  action: z.enum(["insert", "update", "delete"]),
  work_log: workLogRowSchema,
});

export function parseWorkLogChange(payload: unknown): WorkLogChange | null {
  const parsed = workLogChangeSchema.safeParse(payload);
  if (!parsed.success) return null;

  return {
    action: parsed.data.action,
    workLog: toWorkLog(parsed.data.work_log),
  };
}
