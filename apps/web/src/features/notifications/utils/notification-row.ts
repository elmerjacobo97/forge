import { z } from "zod";

import {
  NOTIFICATION_ENTITY_TYPES,
  NOTIFICATION_KINDS,
  type AppNotification,
} from "../types";

export const NOTIFICATION_SELECT =
  "id,kind,title,body,href,entity_type,entity_id,actor_name,read_at,created_at";

export const notificationRowSchema = z.object({
  id: z.string(),
  kind: z.enum(NOTIFICATION_KINDS),
  title: z.string(),
  body: z.string().nullable(),
  href: z
    .string()
    .refine((value) => value.startsWith("/"), "Notification href must be a relative path.")
    .nullable(),
  entity_type: z.enum(NOTIFICATION_ENTITY_TYPES).nullable(),
  entity_id: z.string().nullable(),
  actor_name: z.string().nullable(),
  read_at: z.string().nullable(),
  created_at: z.string(),
});

export function toNotification(value: unknown): AppNotification {
  const row = notificationRowSchema.parse(value);
  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    body: row.body,
    href: row.href,
    entityType: row.entity_type,
    entityId: row.entity_id,
    actorName: row.actor_name,
    readAt: row.read_at,
    createdAt: row.created_at,
  };
}
