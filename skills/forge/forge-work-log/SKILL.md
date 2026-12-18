---
name: forge-work-log
description: "Use when logging, listing, searching, updating, or deleting Forge Work Log entries (off-ticket work such as meetings, reviews, support, milestones, or daily logs) via MCP (forge_*_work_log) or CLI (forge-cli log)."
license: MIT
metadata:
  author: elmerjacobo97
  version: "1.0.0"
---

# Forge Work Log (`forge_*_work_log` or `forge-cli log`)

Record and manage off-ticket work entries (meetings, code/design reviews, support, milestones, and other non-ticket work). Entries sync to the same Supabase `work_logs` table shown in `/work-log` and `/today`.

## Transport: MCP or CLI

With the Forge MCP connector, prefer the `forge_*_work_log` tools. Without it, use `forge-cli log` (requires `forge-cli >= 0.17.0`).

MCP `create`/`update` and CLI (`--json` `forgeUrl` or `forge:` line) results include the direct Forge Work Log URL (`https://forge.elmerjacobo.dev/work-log?week=YYYY-MM-DD`). Always show it to the user.

| Action | MCP | CLI |
| --- | --- | --- |
| List / search | `forge_list_work_logs` | `forge-cli log list` |
| Read one | *(filter with `forge_list_work_logs`)* | `forge-cli log get <id>` |
| Create | `forge_create_work_log` | `forge-cli log add` |
| Update | `forge_update_work_log` | `forge-cli log update <id>` |
| Delete | `forge_delete_work_log` | `forge-cli log delete <id>` |

## Fields and validation

| Field | MCP arg | CLI flag | Rules |
| --- | --- | --- | --- |
| Summary | `summary` | `--summary <text>` (or 1st positional) | Required on create, 2–240 chars |
| Kind | `kind` | `--kind <kind>` | `meeting` \| `review` \| `support` \| `milestone` \| `other` (default `other`) |
| Project | `projectId` | `--project <uuid>` (`--project-id`) | Optional; omit for General; `--clear-project` or `projectId: null` to clear |
| Duration | `durationMinutes` | `--duration <val>` | Optional; `1..1440` minutes (`15m`, `1h`, `1h30m`, or integer minutes in CLI); `--clear-duration` or `durationMinutes: null` to clear |
| Participants | `participants` | `--participants <a,b>` | Optional; normalized lowercase; incremental updates use `addParticipants`/`removeParticipants` (`--add-participants`/`--remove-participants`) and cannot combine with full replace |
| Notes | `notes` | `--notes <markdown>` | Optional markdown; `--clear-notes` or `notes: null` to clear |
| Occurred at | `occurredAt` | `--at <iso>` | Optional ISO 8601 timestamp; cannot be in the future |

## Common examples

```bash
# Add a meeting entry
forge-cli log add "Weekly sync with product" \
  --kind meeting \
  --duration 30m \
  --participants alice,bob \
  --json

# Add a project-scoped review entry
forge-cli log add "PR review for auth flow" \
  --kind review \
  --project <projectId> \
  --duration 45m \
  --json

# List entries in a date window
forge-cli log list --from 2026-12-14T00:00:00Z --kind meeting --json

# Update incrementally
forge-cli log update <id> --duration 1h --add-participants carlos --json

# Delete
forge-cli log delete <id> --json
```

## Agent checklist

- Always show the Forge Work Log URL (`forgeUrl` from MCP/CLI JSON, or `forge:` line from CLI text) after create/update.
- Use **`forge-cli`** (never bare `forge`) when using the CLI.
- Prefer `--json` when parsing CLI output.
- Do not invent `projectId` or `occurredAt`; omit them unless the user specifies a project or past timestamp.
- Only delete an entry when the user explicitly asks.
- For Friday weekly summaries combining tickets and work logs, use the `forge-weekly` skill (`forge_activity_report` / `forge-cli ticket report`).
