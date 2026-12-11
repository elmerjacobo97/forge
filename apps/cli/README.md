# `@codigoconelmer/forge-cli` (`forge-cli`)

Node CLI for Forge resources, ideas, notes, and Dev Board against the linked Forge Supabase project.

npm package: **`@codigoconelmer/forge-cli`**. Binary name is **`forge-cli`** (not `forge`) to avoid clashing with Laravel Forge CLI / Herd.

## Install (npm)

```bash
npm install -g @codigoconelmer/forge-cli
forge-cli --version
forge-cli --help
```

Package page: https://www.npmjs.com/package/@codigoconelmer/forge-cli

## Setup (from this monorepo)

```bash
# from repo root
pnpm install
pnpm --filter ./apps/cli build

# optional: put forge-cli on your PATH
cd apps/cli && pnpm link --global
```

Or run without a global link:

```bash
pnpm --filter ./apps/cli forge-cli -- --help
```

## npm Trusted Publishing (one-time setup)

Releases publish `@codigoconelmer/forge-cli` from GitHub Actions via
[Trusted Publishing](https://docs.npmjs.com/trusted-publishers) (OIDC). No
long-lived `NPM_TOKEN` is required for the happy path.

Configure once on npm (package or scope settings → **Trusted Publisher**):

| Field                | Value             |
| -------------------- | ----------------- |
| Provider             | GitHub Actions    |
| Organization or user | `elmerjacobo97`   |
| Repository           | `forge`           |
| Workflow filename    | `publish-cli.yml` |
| Environment name     | _(leave empty)_   |

The workflow file must remain `.github/workflows/publish-cli.yml` (filename
match is required). After this is saved on npm, pushing a tag `vX.Y.Z` whose
commit is on `main` and whose version matches `apps/cli/package.json` runs
build, test, and `npm publish` with provenance.

## Release flow

Publish only from **`main`**. Do **not** create release tags from `development`
or other feature branches — the workflow rejects tags whose commit is not on
`origin/main`.

1. Merge the release work into `main`.
2. On `main`, bump `version` in `apps/cli/package.json` (e.g. `0.1.0`) and
   commit that change on `main`.
3. Create the matching tag on that same `main` commit:
   ```bash
   git checkout main
   git pull origin main
   # version in apps/cli/package.json must already be X.Y.Z
   git tag vX.Y.Z
   git push origin vX.Y.Z
   ```
4. GitHub Actions (`.github/workflows/publish-cli.yml`) verifies the tag
   matches `version`, builds and tests the CLI, then publishes to npm with
   provenance.
5. Confirm with:
   ```bash
   npm install -g @codigoconelmer/forge-cli
   forge-cli --version
   forge-cli --help
   ```

Local check before tagging:

```bash
pnpm check-cli-release-tag -- vX.Y.Z
```

## Configure and sign in

From this monorepo, `init` can read `NEXT_PUBLIC_SUPABASE_URL` and
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from `apps/web/.env.local` (or Vite-prefixed
equivalents from `apps/web/.env`):

```bash
forge-cli init --from-web-env
# or interactive with detected defaults
forge-cli init
# or explicit values
forge-cli init --url https://project.supabase.co --publishable-key <key>

forge-cli login --email you@example.com
forge-cli whoami
forge-cli logout
```

Config and session live under `~/.forge/` with `0600` file modes. Config stores
the Supabase project URL and publishable key. Session stores user ID plus Node/mobile
access and refresh tokens; authenticated commands refresh and rotate these
tokens before database access.

## Resources

```bash
forge-cli resource create \
  --title "React docs" \
  --url "https://react.dev" \
  --category docs \
  --description "Official React documentation" \
  --tags react,docs

forge-cli resource list
forge-cli resource list --json
forge-cli resource get <id> --json
forge-cli resource update <id> --title "New title"
forge-cli resource delete <id>

# Backward-compatible alias; shares the same resources table
forge-cli bookmark list --json
```

Categories: `docs` | `git` | `tool` | `article` | `other`.

Resources use categories `docs` | `git` | `tool` | `article` | `other`.
Both commands access the same Supabase `resources` rows shown in web `/resources`.
`--json` applies to `create|list|get|update|delete`.

## Ideas

```bash
forge-cli idea create \
  --title "Coffee meetup app" \
  --content "Join strangers for coffee at local cafés" \
  --category mobile \
  --tags social,local \
  --links https://example.com/inspiration

forge-cli idea list
forge-cli idea list --json
forge-cli idea list --limit 10 --offset 10
forge-cli idea get <id> --json
forge-cli idea update <id> --status building
forge-cli idea update <id> --links ""     # clears the links array
forge-cli idea delete <id>
```

Statuses: `seed` | `exploring` | `building` | `parked` | `shipped` (default
`seed`). Categories: `app` | `web` | `mobile` | `business` | `other` (default
`other`). `--links` takes up to 10 comma-separated URLs. Ideas sync to the
Supabase `ideas` table (same as the web `/ideas` tool). `--json` applies to
`create|list|get|update|delete`.

## Notes

```bash
forge-cli note add \
  --title "Expo SDK 52 router" \
  --content "Use expo-router v4 layout" \
  --tags expo,rn-0.76 \
  --project-id <id>            # optional; omit for a global note

forge-cli note list --q router --tag expo
forge-cli note list --project-id <id> --json
forge-cli note get <id> --json
forge-cli note update <id> --tags ""      # clears the tags
forge-cli note update <id> --clear-project
forge-cli note delete <id>
```

## Journal

```bash
forge-cli journal week                          # current week, Monday to Sunday
forge-cli journal week --week 2026-11-09 --project-id <id> --json
forge-cli journal add --kind meeting --body "Sync with the client" --date 2026-11-10
forge-cli journal update <id> --body "Sync with the client and design"
forge-cli journal update <id> --clear-project
forge-cli journal delete <id>
```

`--kind` is `meeting`, `task` or `other`. The week uses `FORGE_TIME_ZONE` (default `America/Lima`) to decide which day a meeting or ticket event falls on; `--time-zone` overrides it.

`--content` is markdown. Tags are stored lowercase. `list --q` searches title,
content and exact tag. Notes sync to the Supabase `notes` table (same as the web
`/notes` tool). `--json` applies to `add|list|get|update|delete`.

## Dev Board projects

```bash
forge-cli project create --name "Forge"
forge-cli project create --name "Forge" --description "Dev tools"
forge-cli project list
forge-cli project list --json
forge-cli project get <id>
forge-cli project update <id> --name "New name"
forge-cli project delete <id>
```

`--name` is required on create (1-80). `--description` defaults to `""` (max
2000). Delete uses `delete_empty_dev_board_project` and fails if tickets remain.
`--json` applies to `create|list|get|update|delete`.

### Project map

Modules and step-by-step flows of a project, written by an agent and read in the
web at `/dev-board/<projectId>/flows`.

```bash
forge-cli project map get <projectId>
forge-cli project map module set <projectId> dev-board --name "Dev Board" --depends-on auth
forge-cli project map module delete <projectId> dev-board
forge-cli project map flow get <projectId> create-project
forge-cli project map flow set <projectId> --file flow.json
forge-cli project map flow delete <projectId> create-project
```

`flow set` reads the flow from a JSON file (`moduleSlug`, `slug`, `title`,
`summary?`, `commit?`, `steps` with 1-20 items). An invalid file fails before
calling the service. `--json` applies to every `map` command. The skill
`skills/forge/forge-flows/SKILL.md` explains how an agent generates flows.

## Dev Board tickets

```bash
forge-cli ticket create --project-id <projectId> --title "Ship CLI tickets"
forge-cli ticket create --project-id <projectId> --title "WIP" --column in_progress --priority high
forge-cli ticket create --project-id <projectId> --title "Plan release" --complexity high --start-date "2026-09-28T21:29:00-06:00" --due-date "2026-10-02T17:00:00-06:00"
forge-cli ticket create --project-id <projectId> --title "Write meeting recap" --responsible "Alex"
forge-cli ticket list --project-id <projectId>
forge-cli ticket list --project-id <projectId> --column todo --json
forge-cli ticket get <id>
forge-cli ticket update <id> --title "New title" --priority med
forge-cli ticket update <id> --complexity medium --start-date "2026-09-28T21:29:00-06:00"
forge-cli ticket update <id> --clear-complexity --clear-start-date --clear-due-date
forge-cli ticket update <id> --branch dev/handoff --pr-url "https://github.com/acme/forge/pull/17"
forge-cli ticket update <id> --responsible "Alex"
forge-cli ticket update <id> --clear-responsible
forge-cli ticket update <id> --clear-branch --clear-pr-url
forge-cli ticket move <id> --column in_progress
forge-cli ticket move <id> --column validation
forge-cli ticket move <id> --column review --branch dev/handoff --pr-url "https://github.com/acme/forge/pull/17"
forge-cli ticket adjust-time <id> --set 1h30m
forge-cli ticket adjust-time <id> --set-total 20m
forge-cli ticket adjust-time <id> --remove-last
forge-cli ticket adjust-time <id> --stop-at now
forge-cli ticket adjust-time <id> --stop-with 3h
forge-cli ticket next
forge-cli ticket next --project-id <projectId> --json
forge-cli ticket comment <id> --body "Handoff notes" --author agent
forge-cli ticket comments <id> --json
forge-cli ticket report
forge-cli ticket report --days 7 --json
forge-cli ticket report --column review --column done
forge-cli ticket delete <id> --json
```

`--project-id` is required on `create` and `list` and optional on `next`
(default: all projects). Columns: `backlog` | `todo` | `in_progress` |
`validation` | `review` | `done`. Priorities: `low` | `med` | `high`. Ticket writes use
backend RPCs so moves, timers, events, and time entries remain atomic. `--responsible`
sets an optional free-text name (1–120 characters); `--clear-responsible` explicitly
clears it, while updates that omit the field preserve the current value. Meetings
are managed in the web app, not the CLI.

Planning fields are optional: `--complexity low|medium|high`,
`--start-date <timestamp>`, and `--due-date <timestamp>` are available on
`create` and `update`. Dates must be ISO 8601 timestamps with an explicit offset, such as
`2026-09-28T21:29:00-06:00` or a UTC timestamp ending in `Z`. When both dates
are set, Start Date must be on or before Due Date. Updates preserve planning
fields that are omitted; use `--clear-complexity`, `--clear-start-date`, or
`--clear-due-date` to clear them explicitly. A field cannot be set and cleared
in the same update.

Timer-active columns are `in_progress` and `validation`; moving between them
keeps the timer running, and `review`/`done` stop it.

`adjust-time` fixes logged time with exactly one flag: `--set <duration>`
rewrites the last closed session, `--set-total <duration>` sets the logged
total directly (only when the ticket has no time entries; use it to backfill
time spent before the timer started, e.g. planning), `--remove-last` deletes
the last session, and `--stop-at <now|iso>` stops the running session at that
time (`now` equals a pause). `--stop-with <duration>` stops the running session
now and logs that duration even when it exceeds the elapsed time: the session
start moves back so it ends now (use it when the timer was started late).
Durations require a unit (`30m`, `90m`, `1h30m`,
`2h`; `0m` removes the session). With the timer running, `--set` edits the
previous closed session; use `--stop-at` for the current one. Every duration
change leaves an audit comment on the ticket (written by the backend).
Because `--set-total` stores the value in the ticket total rather than in a
time entry, a later `--set`, `--remove-last`, `--stop-at` or `--stop-with` recomputes the
total from entries and drops the backfilled time.

`next` returns the best pending `todo` ticket ranked by priority
(`high → med → low`, ties by board position) plus its project, its comments,
and an `inProgress` warning list (tickets in `in_progress` or `validation`).
With no pending work, text says `No pending tickets.` and `--json` returns
`{ "ticket": null, ... }` (exit 0). `next` is read-only.

`comment` requires `--body` (1–5000) and accepts `--author user|agent`
(default `user`); comments are append-only plain text, listed oldest first by
`comments` (the web dialog renders their GFM markdown; the CLI prints the raw
body). Handoff fields: `--branch` (1–200), `--pr-url` (http/https, max
2048), `--clear-branch`, `--clear-pr-url`. `update` without them keeps the
current values; `move` writes the handoff atomically with the column change.

`report` summarizes activity for the weekly meeting: every ticket with events
or comments inside a rolling window (default 7 days), with its project, its
in-window events, and its in-window comments. `--days` (1-90), `--since` /
`--until` (ISO 8601; `--since` overrides `--days`), `--column` (repeatable,
filters by the ticket's current column), and `--project-id` (optional scope).
Tickets currently in `backlog` are always excluded. `--json` returns
`{ from, to, days, tickets }`.

`--json` applies to every ticket command. With it, delete returns
`{"deleted":true,"id":"..."}` and any error prints
`{"error":{"message":"..."}}` to stderr with exit code 1 while stdout stays
clean. Existing `--json` responses keep camelCase output fields; commands
without `--json` keep their text output.

## JSON output and errors

`--json` is available on every command across `bookmark`, `resource`,
`project`, and `ticket`, including the `delete` subcommands. Deletes accept
`--json` and return `{"deleted":true,"id":"..."}`. When `--json` is active,
failures write `{"error":{"message":"..."}}` to stderr and exit 1; stdout
carries only the successful payload.

## Tests

```bash
pnpm --filter ./apps/cli test
```

Unit tests validate command inputs, stable formatting, and untrusted PostgREST
row/RPC response mapping. They do not call the live backend.

## Agent skills

The `forge-*` skills (bookmarks, resources, projects, tickets, weekly) live in the global agent skill directory, not in this repo:

- Source of truth: `~/.agents/skills/forge-<area>/`
- Claude Code symlinks: `~/.claude/skills/forge-<area>`

They drive the global `forge-cli` binary, so they work from any directory.
