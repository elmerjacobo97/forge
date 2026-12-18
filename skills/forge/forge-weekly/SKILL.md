---
name: forge-weekly
description: "Use when building a weekly Forge activity report for the Friday meeting, including reporte semanal, actividades de la semana, or weekly report. Reads Forge Dev Board ticket activity and Work Log entries."
license: MIT
metadata:
  author: elmerjacobo97
  version: "2.2.0"
---

# Weekly report (`forge_activity_report` or `forge-cli ticket report`)

Summarize what the owner did on Dev Board tickets **and** off-ticket Work Log entries (meetings, reviews, support, milestones) in the last 7 days, for the Friday afternoon meeting. This is **not** a time tracker: no hours, no durations, no timestamps in the narrative.

## Preconditions

- With the Forge MCP connector, use `forge_activity_report` (and `forge_list_work_logs` / `forge_create_work_log` / `forge_update_work_log` / `forge_delete_work_log` when the user explicitly asks to log or inspect off-ticket work). Without it, use the CLI: `forge-cli ticket report --json` and `forge-cli log`.
- Auth works (`forge-cli whoami`); if not, run the `forge-tickets` skill login steps first.

## Workflow

1. Fetch combined activity (read-only):

   ```bash
   forge-cli ticket report --days 7 --json
   ```

   MCP: `forge_activity_report` with `days: 7` (or explicit `since`/`until` and optional `projectId`).

   The response includes `{ window, summary, tickets, workLogs }`:
   - `tickets`: active/completed Dev Board tickets with events and comments.
   - `workLogs`: off-ticket entries enriched with `project` (`{ id, name } | null`), ordered newest first.
   - `summary`: `{ ticketCount, workLogCount, workLogMinutes }`.

2. Write the report in the owner's language (default Spanish), in chat only:
   - One-line summary first: projects touched, tickets done, waiting in review/validation, still in progress, plus off-ticket highlights when present.
   - Group by project (and a **General** section for `workLogs` with `project: null`); combine ticket bullets and relevant `workLogs` (`meeting`, `review`, `support`, `milestone`, `other`).
   - Classify ticket work by intent, inferred from title, comments, and branch: `fix`, `feat`, `refactor`, `docs`, `chore`, `mejora`, `investigación`. If intent is unclear, use neutral wording; never invent it.
   - Aim for 10–20 bullets: readable aloud, not a changelog.

3. Never include: hours, durations, timers, raw ISO timestamps, event-type dumps, ids, or file lists.

## Rules

- **Read-only**: while building a report, never move tickets, write comments, create work logs, or touch code.
- Empty window: if both `tickets` and `workLogs` are empty, say nothing was tracked in that range and offer another window. Do not fill it with guesses.
- Asked for finished work only: filter tickets to `review` and `done`.
