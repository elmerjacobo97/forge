---
name: forge-posts
description: "Use when planning, listing, searching, creating, scheduling, rescheduling, updating, or deleting TikTok posts in the Forge content calendar (/posts), or saving a post's title, caption, pinned comment, or file path, via MCP (forge_*_post) or CLI (forge-cli post)."
license: MIT
metadata:
  author: elmerjacobo97
  version: "1.0.0"
---

# Forge Posts (`forge_*_post` or `forge-cli post`)

Manage the TikTok content calendar shown in the web `/posts`. Forge stores the plan and the texts to copy; it does not publish to TikTok.

## Transport: MCP or CLI

With the Forge MCP connector, prefer the `forge_*_post` tools. Without it, use `forge-cli post` (requires `forge-cli >= 0.18.0`).

| Action | MCP | CLI |
| --- | --- | --- |
| List / search | `forge_list_posts` | `forge-cli post list` |
| Read one, with every text | `forge_get_post` | `forge-cli post get <id>` |
| Create | `forge_create_post` | `forge-cli post create` |
| Update | `forge_update_post` | `forge-cli post update <id>` |
| Delete | `forge_delete_post` | `forge-cli post delete <id>` |

Lists return summaries without the caption and notes. Read the post before you edit one of its texts.

## States

| State | How to get it |
| --- | --- |
| Idea | `isScheduled: false` or `--idea` (default on create). The date is optional |
| Scheduled | `isScheduled: true` or `--scheduled`: the post is made and scheduled in TikTok. Needs a date |
| Published | Automatic when the date passes (Lima time). It cannot be set |

## Fields

| Field | MCP and `--input` name | CLI flag | Rules |
| --- | --- | --- | --- |
| Topic | `title` | `--title` or 1st positional | Required, 2–240 chars. Internal name, not the TikTok title |
| Account | `account` | `--account` | Required, e.g. `@name`. Copy it exactly from an existing post |
| Date and time | `scheduledOn`, `scheduledTime` | `--date`, `--time` | Local: `YYYY-MM-DD` and `HH:MM`. A time needs a date |
| Format | `format` | `--format` | `carousel` \| `video` \| `both` |
| Texts to copy | `postTitle`, `caption`, `pinnedComment` | `--post-title`, `--caption`, `--pinned-comment` | Stored exactly as sent. Max 500, 5000, and 1000 chars |
| File to upload | `assetPath` | `--asset` | Path of the `.zip` or `.mp4` |
| Planning | `music`, `keyword`, `context`, `sourceUrl`, `pillar`, `category`, `goal`, `blogStatus` | `--music`, `--keyword`, `--context`, `--source`, `--pillar`, `--category`, `--goal`, `--blog` | `blogStatus`: `none` \| `pending` \| `published` |
| Notes | `notes` | `--notes` | Markdown: angle, hooks, things to check |
| Metrics | `views`, `likes`, `comments`, `shares` | same names | Whole numbers |

To clear a field: `null` in MCP, `--clear music,time` in the CLI.

## Common examples

```bash
# Is the topic already there?
forge-cli post list --q ripgrep --json

# What is scheduled this week?
forge-cli post list --status scheduled --from 2027-01-11 --to 2027-01-17

# Create with exact texts: write the JSON file first, then
forge-cli post create --input post.json --json

# Reschedule
forge-cli post update <id> --date 2027-01-20 --json
```

`post.json` uses the field names of the table:

```json
{
  "title": "ripgrep: search your whole project",
  "account": "@name",
  "isScheduled": true,
  "scheduledOn": "2027-01-17",
  "scheduledTime": "12:30",
  "format": "video",
  "caption": "Line 1\n\n#cli #dev"
}
```

## Agent checklist

- Search the topic before you create a post, so you do not duplicate it.
- For captions, use MCP or `--input`. With `--caption`, the shell can change `$`, backticks, and line breaks.
- Mark a post as scheduled only when the user says it is made and scheduled. If unsure, leave it as an idea.
- Do not invent dates, accounts, or metrics.
- Always show `forgeUrl` (or the `forge:` line) after create or update.
- Delete only when the user explicitly asks; it cannot be undone.
- Use **`forge-cli`**, never bare `forge`, and `--json` when you parse the output.
