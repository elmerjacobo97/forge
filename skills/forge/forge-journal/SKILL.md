---
name: forge-journal
description: "Use when the user wants to log something in their Forge weekly journal: anota que me reuní con X, registra que hoy hice Y, agrega a la bitácora. Also use to read a week of the journal."
license: MIT
metadata:
  author: elmerjacobo97
  version: "1.0.0"
---

# Forge journal (`forge-cli journal` or MCP)

The journal is one short line per thing the user did on a day. The weekly view (Monday to Sunday) also shows meetings and ticket activity by itself, so only log what those two do not already capture.

Use the global binary **`forge-cli`** (not Laravel Forge's `forge`):

```bash
npm install -g @codigoconelmer/forge-cli@latest
forge-cli journal --help   # fails with "Unknown command: journal" on older versions: update
```

## Transport: CLI or MCP

With the Forge MCP connector, use the `forge_*_journal_entry` tools and `forge_week_log` (no `init`/`login`). Without it, use `forge-cli journal`. The rules are the same.

| Action    | CLI                                 | MCP                          |
| --------- | ----------------------------------- | ---------------------------- |
| Read week | `journal week --week <date> --json` | `forge_week_log`             |
| Add       | `journal add --kind … --body …`     | `forge_create_journal_entry` |
| Edit      | `journal update <id> …`             | `forge_update_journal_entry` |
| Delete    | `journal delete <id>`               | `forge_delete_journal_entry` |

One-time CLI setup: `forge-cli init --from-web-env` (inside the forge monorepo) or `forge-cli init`, then `forge-cli login --email "<email>"`.

## When to log

Log an entry when the user tells you something they did that is not a ticket move or a meeting record: "anota que me reuní con el cliente", "registra que ayer ayudé a Ana con el deploy", "agrega a la bitácora que hoy hice soporte".

- **Never invent entries.** Log only what the user said, in their words, polished. Do not infer activity from git, tickets, or the conversation.
- Ask one short question only when the day is ambiguous and matters ("¿hoy o ayer?"). Otherwise use today.

## Which kind

| Kind      | Use for                                                          |
| --------- | ---------------------------------------------------------------- |
| `meeting` | A brief mention of a meeting or call: who, about what, one line. |
| `task`    | Work done that is not tracked as a Dev Board ticket.             |
| `other`   | Anything else: support, learning, admin.                         |

If the meeting has context, attendees, or decisions worth keeping, it belongs in Meetings (web `/meetings`), not here. The journal shows meetings from Meetings on its own, so do not log the same meeting twice.

## Dates and projects

- `--date YYYY-MM-DD` defaults to today. Pass it to log a past day ("el martes").
- **Do not ask for a `project-id` when the entry is global.** Link a project only when the user named it or the context makes it certain. Never guess an id; look it up with `forge-cli project list` or `forge_list_projects` if the user named the project.

```bash
forge-cli journal add --kind meeting --body "Sync with the client about the launch date" --date 2026-11-10
forge-cli journal add --kind task --body "Helped Ana debug the staging deploy"
```

## Read, edit, delete

```bash
forge-cli journal week --json            # current week
forge-cli journal week --week 2026-11-02 # any date in that week
forge-cli journal update <id> --body "…" # fix a typo or move it with --date
forge-cli journal delete <id>            # only when the user asks
```

`week` lists each entry with its id. The text a day shows for meetings and tickets is read-only: edit those in Meetings and the Dev Board.

## Agent checklist

- Use **`forge-cli`**, never bare `forge`.
- Log only what the user said; never invent entries.
- Pick the kind from the table; use Meetings for meetings with context and decisions.
- Omit `project-id` for global entries; never guess it.
- Pass `--date` when the user names a past day.
- Delete only when the user asks.
- To summarize a week, use the `forge-weekly` skill.
