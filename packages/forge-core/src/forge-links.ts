import type { Note, Post, Project, Resource, Ticket, WorkLog } from "./types.js";

export const FORGE_WEB_URL = "https://forge.elmerjacobo.dev";

export function projectForgeUrl(project: Pick<Project, "id">): string {
  return `${FORGE_WEB_URL}/dev-board/${project.id}`;
}

export function sharedProjectPath(token: string): string {
  return `/s/p/${encodeURIComponent(token)}`;
}

export function projectShareUrl(project: Pick<Project, "shareToken" | "sharedAt">): string | null {
  if (!project.sharedAt || !project.shareToken) return null;
  return `${FORGE_WEB_URL}${sharedProjectPath(project.shareToken)}`;
}

export function ticketForgeUrl(ticket: Pick<Ticket, "projectId">): string {
  return `${FORGE_WEB_URL}/dev-board/${ticket.projectId}`;
}

export function resourceForgeUrl(resource: Pick<Resource, "title">): string {
  return `${FORGE_WEB_URL}/resources?q=${encodeURIComponent(resource.title)}`;
}

export function docForgeUrl(doc: Pick<Note, "id">): string {
  return `${FORGE_WEB_URL}/docs?doc=${encodeURIComponent(doc.id)}`;
}

export function docShareUrl(doc: Pick<Note, "shareToken" | "sharedAt">): string | null {
  if (!doc.sharedAt || !doc.shareToken) return null;
  return `${FORGE_WEB_URL}/s/${encodeURIComponent(doc.shareToken)}`;
}

const ISO_DATE_PREFIX = /^(\d{4}-\d{2}-\d{2})/;

export function workLogForgeUrl(workLog: Pick<WorkLog, "occurredAt">): string {
  const match = workLog.occurredAt.match(ISO_DATE_PREFIX);
  if (!match) return `${FORGE_WEB_URL}/work-log`;
  return `${FORGE_WEB_URL}/work-log?week=${match[1]}`;
}

/** Opens the post over the month it belongs to, or over the board when it has no date. */
export function postPath({ id, scheduledOn }: Pick<Post, "id" | "scheduledOn">): string {
  const view = scheduledOn ? `month=${scheduledOn.slice(0, 7)}` : "view=board";
  return `/posts?${view}&post=${encodeURIComponent(id)}`;
}

export function postForgeUrl(post: Pick<Post, "id" | "scheduledOn">): string {
  return `${FORGE_WEB_URL}${postPath(post)}`;
}
