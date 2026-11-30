---
name: forge-weekly
description: "Use when building a weekly Forge activity report for the Friday meeting, including reporte semanal, actividades de la semana, bitácora semanal, or weekly report. Reads the Forge weekly journal (entries, meetings, ticket activity)."
license: MIT
metadata:
  author: elmerjacobo97
  version: "2.0.0"
---

# Weekly report (`forge_week_log` or `forge-cli journal week`)

Summarize what the owner did in one calendar week (Monday to Sunday), for the Friday afternoon meeting. Data comes from the Forge journal: the owner's entries, meetings held, and Dev Board ticket activity, already placed on their day. This is **not** a time tracker: no hours, no durations, no timestamps in the narrative.

## Preconditions

- With the Forge MCP connector, use `forge_week_log`. Without it, use the CLI: `forge-cli journal --help` must work (older versions fail with "Unknown command: journal": `npm install -g @codigoconelmer/forge-cli@latest`).
- Auth works (`forge-cli whoami`); if not, run the `forge-tickets` skill login steps first.

## Workflow

1. Fetch the week (read-only):

   ```bash
   forge-cli journal week --json
   ```

   MCP: `forge_week_log` with `weekStart` set to the Monday (`YYYY-MM-DD`). The CLI takes any date in the week with `--week <date>` and defaults to the current week.

   **Calendar week**: Monday to Sunday. On Friday, the current week is the one to report. For another week pass its Monday (or any date in it for the CLI). `--project-id` / `projectId` scopes everything to one project.

2. Read `days[]` (always 7). Each day has:
   - `entries`: lines the owner logged, each with a `kind` (`meeting`, `task`, `other`).
   - `meetings`: meetings held that day.
   - `tickets`: tickets with activity that day, with only that day's moves and comments, and their **current** column. Backlog tickets never appear.

   A ticket with activity on two days appears on both: report it once, as one piece of work.

3. Write the report in the owner's language (default Spanish), in chat only:
   - One-line summary first: projects touched, tickets done, waiting in review/validation, still in progress, meetings held.
   - Group by project; work without a project goes under a short general section. One bullet per ticket, meeting, or entry: what was done (one phrase) plus current state for tickets.
   - Classify ticket work by intent, inferred from title, comments, and branch: `fix`, `feat`, `refactor`, `docs`, `chore`, `mejora`, `investigación`. If intent is unclear, use neutral wording; never invent it.
   - Mention the weekday (lunes, martes…) only when it adds context.
   - Aim for 10–20 bullets: readable aloud, not a changelog.

4. Never include: hours, durations, timers, raw ISO timestamps, event-type dumps, ids, or file lists.

## Rules

- **Read-only**: while building a report, never move tickets, write comments, add entries, or touch code.
- Empty week (no entries, meetings, or tickets): say nothing was tracked that week and offer another week. Do not fill it with guesses.
- Work not in the journal: if the owner dictates it, offer to log it with the `forge-journal` skill first, then re-read the week. Never invent it.
- Asked for finished work only: keep tickets whose current column is `review` or `done`, plus meetings and entries.
