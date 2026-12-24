---
name: forge-notes
description: "Use when saving or looking up Forge docs & specs (notes, specs, meeting summaries, decisions), sharing read-only review links (/s/[token]), or reading/resolving client comments. Search docs before relying on memory for the user's own setups; save a doc when you solve something worth keeping or draft a spec."
license: MIT
metadata:
  author: elmerjacobo97
  version: "2.3.0"
---

# Forge Docs & Specs (`forge-cli doc` / `note` or MCP)

Docs & Specs are the user's private workspace for knowledge, technical specs, meeting summaries, and architectural decisions — with optional read-only public links (`/s/[token]`) for client review and comments.

Use the global binary **`forge-cli`** (not Laravel Forge's `forge`):

```bash
npm install -g @codigoconelmer/forge-cli@latest
forge-cli doc --help    # alias: forge-cli note --help
```

Docs sync to the Supabase `notes` and `note_comments` tables used by the web `/docs` and `/dev-board/[projectId]/docs` views. Auth is per-user; there is no offline mode.

## Transport: CLI or MCP

With the Forge MCP connector, use the `forge_*_doc` tools (the legacy `forge_*_note` tools remain as aliases). Without it, use `forge-cli doc` (or its alias `forge-cli note`).

MCP `create`/`get`/`update`/`share` and CLI (`--json` `forgeUrl` or `forge:` line) results include the direct Forge doc URL (`https://forge.elmerjacobo.dev/docs?doc=<id>`), plus `shareUrl` (`https://forge.elmerjacobo.dev/s/<token>`) when shared. Always show those links to the user.

| Action           | CLI                                                         | MCP                          |
| ---------------- | ----------------------------------------------------------- | ---------------------------- |
| Search / list    | `doc list --q … --kind … --status … --tag … --project-id …` | `forge_list_docs`            |
| Read             | `doc get <id>`                                              | `forge_get_doc`              |
| Create           | `doc add --title … --content … --kind … --status …`         | `forge_create_doc`           |
| Update           | `doc update <id> …`                                         | `forge_update_doc`           |
| Delete           | `doc delete <id>`                                           | `forge_delete_doc`           |
| Share / unshare  | `doc share <id> --enable \| --disable [--regenerate] [--comments on\|off]` | `forge_share_doc`            |
| List comments    | `doc comments <id>`                                         | `forge_list_doc_comments`    |
| Resolve / reopen | `doc comments <id> --resolve <cid> \| --reopen <cid>`       | `forge_resolve_doc_comment`  |

One-time CLI setup: `forge-cli init --from-web-env` (inside the forge monorepo) or `forge-cli init`, then `forge-cli login --email "<email>"`.

## Document kinds and statuses

- **Kinds (`--kind`):** `note` (default), `spec`, `meeting`, `decision`.
- **Statuses (`--status`):** `draft`, `in_review`, `approved`, or `null` (omitted).
  - Creating a `spec` without an explicit status defaults to `draft`.
  - Creating a `note`, `meeting`, or `decision` without an explicit status leaves it `null`.

## Diagrams

A ```` ```mermaid ```` block is drawn in the web and in shared links (flowcharts, states, sequences, and the other Mermaid 13 types). Put labels with spaces, parentheses, or symbols in quotes: `a["Fecha (opcional)"]`. A block with an error shows its text and the reason instead of the drawing.

## When to search

Search before answering from memory when the question touches the user's own setup, existing specs, or decisions:

```bash
forge-cli doc list --q "expo router" --json
forge-cli doc list --kind spec --status in_review --json
forge-cli doc list --project-id <projectId> --json
```

`--q` matches title, content, and an exact tag. If it returns nothing, try one broader term or a `--tag`; do not loop.

## When to save

Save a doc when, during the task, you:

1. Found that the official docs or your first answer were wrong for the user's setup, and what fixed it (`note`).
2. Got a config or command sequence working that was hard to find (`note`).
3. Drafted a technical spec or design plan (`spec`, starts in `draft`).
4. Captured a meeting summary (`meeting`) or architectural decision (`decision`).

Do not save: secrets, tokens, passwords, API keys, `.env` values, or private URLs with credentials; things already obvious in the code or git history; one-off task status (that is a ticket comment).

## Create, update, share, and review comments

```bash
# Create a project spec (status defaults to draft)
forge-cli doc add \
  --title "Auth Architecture Spec" \
  --content "# Overview\n\nUse Supabase Auth with PKCE." \
  --kind spec \
  --project-id <projectId> \
  --tags auth,spec

# Move spec to review and enable public share link (/s/<token>)
forge-cli doc update <id> --status in_review
forge-cli doc share <id> --enable --json

# Rotate or revoke the public link
forge-cli doc share <id> --enable --regenerate
forge-cli doc share <id> --disable

# Keep the link, but without reader comments
forge-cli doc share <id> --enable --comments off

# Inspect and resolve client comments
forge-cli doc comments <id> --json
forge-cli doc comments <id> --resolve <commentId>
forge-cli doc comments <id> --reopen <commentId>
```

Each comment has `sectionTitle`, the heading it is about (`null` for the whole doc). Read that section before you change the doc, and resolve the comment only after the change is saved. If the heading was renamed later, `sectionTitle` keeps the old name.

With comments off, readers neither see nor write them; the owner and `doc comments` still list the existing ones. In MCP it is `commentsEnabled` in `forge_share_doc`.

MCP `forge_update_doc` also accepts `addTags` / `removeTags` for incremental tag changes (not combined with `tags`).

## Agent checklist

- To send several docs at once, share each one and then the project: `project share <projectId> --enable` or `forge_share_project` (skill `forge-projects`). A shared doc in a project appears on that link.
- Always show the Forge doc URL (`forgeUrl` from MCP/CLI JSON, or `forge:` line from CLI text) after create/get/update/share — plus `shareUrl` when sharing is enabled.
- Use **`forge-cli`**, never bare `forge`.
- Prefer `doc` / `forge_*_doc` (`note` / `forge_*_note` remain valid aliases).
- Search docs before answering from memory about the user's own setups or specs.
- Never store secrets or credentials in a doc.
- Keep titles specific, tags lowercase, and omit `--project-id` for personal/global docs.
- Update an existing doc instead of adding a duplicate.
- Delete only when the user asks.
- Deployment steps are tickets on the Dev Board (skill `forge-tickets`), not docs.
