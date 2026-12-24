# Forge

Forge is a personal developer workspace: **Today** (daily home), **Projects** (Kanban, Review Inbox, timers & analytics), **Work Log** (off-ticket work & Weekly Summary), **Posts** (TikTok content calendar), **Docs & Specs** (notes, specs, shareable `/s/[token]` review links), and **Resources** (bookmarks). Web, CLI, and MCP share the same Supabase backend.

## Stack

- **Web:** Next.js 16 (App Router, Server Components, Server Actions) + React 19 + strict TypeScript + Tailwind CSS 4 + shadcn/ui.
- **Backend:** Supabase (Postgres with RLS, auth, and transactional RPCs).
- **CLI:** `@codigoconelmer/forge-cli` (`forge-cli` binary) on the same Supabase project.
- **MCP:** Remote Cloudflare Worker (`apps/mcp`) with GitHub OAuth 2.1 over `@forge/core`.
- **Approach:** browser-first, no Tauri, Rust, or native IPC.

## Structure

```
apps/web              Next.js 16: routes in src/app, features in src/features
apps/cli              forge-cli: projects, tickets, docs, posts, work logs, and resources
apps/mcp              Remote MCP: Dev Board, docs/notes, posts, work logs, and resources tools
packages/forge-core   Shared Supabase schemas, services, and helpers (runtime-agnostic)
skills/forge          Agent skills for Claude Code, Cursor, Codex, OpenCode, and Antigravity
supabase/migrations   Supabase schema (tables, RLS, RPCs)
docs                  Product, setup guides, and coding standards
specs                 Feature specifications
```

Each feature in `apps/web/src/features/<feature>` owns its `components/`, `hooks/`, `schemas/`, `services/`, `types/`, `utils/`, and `actions.ts` (Server Actions). Routes in `src/app` are thin and only compose features. Web tests live next to the module they cover; CLI, core, and MCP tests live in each package's `tests/` directory.

## Commands

```bash
pnpm install       # Install dependencies
pnpm dev           # Web in development
pnpm build         # Build core, web, and CLI (includes typecheck)
pnpm test          # Core, web, CLI, and MCP tests (Vitest)
pnpm test:watch    # Core, web, and CLI tests in watch mode
pnpm test:coverage # Core, web, and CLI tests with V8 coverage
pnpm lint          # ESLint
pnpm format        # Prettier
pnpm doctor        # React Doctor (web)
```

To run a single web test: `pnpm --filter @forge/web exec vitest run --config tests.config.ts <path>`. For the CLI: `pnpm --filter ./apps/cli exec vitest run tests/<group>/<file>.test.ts`.

## Web tools

- **Today (`/today`):** Daily home with active `in_progress` tickets, Review Inbox preview, inline Quick Log, and current-week summary with one-click Markdown copy.
- **Projects (`/dev-board`, `/dev-board/inbox`):** Multi-project Kanban with timers, editable time sessions, handoff fields, Review Inbox, and analytics.
- **Work Log (`/work-log`):** Off-ticket entries (meetings, reviews, support, milestones) and Weekly Summary export.
- **Docs & Specs (`/docs`, `/dev-board/[projectId]/docs`, `/s/[token]`):** Markdown docs, specs, meeting notes, decisions, and optional read-only public review links with client comments.
- **Posts (`/posts`):** Content calendar and board for TikTok posts, with copy buttons for the title, description, and pinned comment.
- **Resources (`/resources`):** Categorized developer links and bookmarks.

## CLI

```bash
forge-cli init --from-web-env              # Configure against the Supabase project
forge-cli login --email "<email>"
forge-cli project list
forge-cli ticket list --project-id <id>
forge-cli ticket report --days 7 --json
forge-cli log add "Weekly sync" --kind meeting --duration 30m
forge-cli post list --status scheduled
forge-cli doc list --q router
forge-cli resource list --json             # alias: bookmark
```

Session and configuration are stored in `~/.forge/` with `0600` permissions.

## Agent skills

Forge skills live in `skills/forge/` and work in Claude Code, Cursor, Codex, OpenCode, and Antigravity. Once installed, you do not invoke them manually — just ask your agent in natural language and it loads the matching skill, using MCP when connected or `forge-cli` otherwise.

### Install

```bash
npx skills@latest add elmerjacobo97/forge
```

To install them inside a specific project:

```bash
git clone https://github.com/elmerjacobo97/forge.git ~/.forge
cd ~/my-project
~/.forge/scripts/install-to-agent.sh cursor
```

The argument is `claude`, `cursor`, `codex`, `antigravity`, or `opencode`. Run it from the target project, not from Forge. With `claude` it creates symlinks in the project's `.claude/skills/`; with `codex` and `antigravity` it copies the skills and replaces the previous copy.

### Available skills & use cases

| Skill | Purpose | Example prompt |
| --- | --- | --- |
| `forge-tickets` | End-to-end Dev Board ticket workflow: start work (`in_progress` + branch), pick next pending ticket, log/adjust human time estimates, hand off to `validation` with agent comments, and track spec groups. | *"Work on ticket `<id>`"*, *"Pick the next pending ticket in Forge"*, *"Add 45m to ticket `<id>` for Tuesday"* |
| `forge-projects` | Create, list, read, rename, or delete empty Dev Board projects. | *"Create a new Forge project called `MyApp`"* |
| `forge-work-log` | Log, list, update, or delete off-ticket work (meetings, PR reviews, support, milestones) synced with `/today` and `/work-log`. | *"Log a 30m meeting with Ana about auth architecture"*, *"Update my last work log to 45m"* |
| `forge-posts` | Plan, list, create, reschedule, update, or delete TikTok posts of the `/posts` calendar, with the exact title, caption, and pinned comment. | *"Add this carousel to Forge for Friday at 12:30"*, *"What posts do I have scheduled this week?"* |
| `forge-notes` | Manage Docs & Specs (`note`, `spec`, `meeting`, `decision`), search personal knowledge before answering from memory, manage `/s/[token]` public review links, and resolve client comments. | *"Search my Forge docs for GitHub OAuth setup"*, *"Save this spec to Forge and enable a public share link"* |
| `forge-weekly` | Read-only Friday weekly activity report combining Dev Board tickets and Work Log entries into concise, speakable bullets (no hours or raw IDs). | *"Build my weekly Forge report for Friday's meeting"* |
| `forge-resources` | Save, list, search, update, or delete categorized developer links (`docs`, `git`, `tool`, `article`, `other`). | *"Save `https://reactbits.dev` as a `docs` resource tagged `react,ui`"* |

## Documentation

- `docs/product.md`: scope and principles.
- `docs/ROADMAP.md`: current status and next steps.
- [`docs/CODING_STANDARDS.md`](docs/CODING_STANDARDS.md): project-specific review and architecture conventions.
- [`docs/github-oauth-setup.md`](docs/github-oauth-setup.md): set up GitHub OAuth for Forge Web locally and in production.
- [`apps/mcp/README.md`](apps/mcp/README.md): remote MCP tools, Cloudflare Worker deploy, and session rotation.
- `AGENTS.md`: agent guidelines and repository conventions.
