# Forge

Forge is a personal developer workspace: Dev Board, Meetings, Ideas, Notes, Resources for programming links, Uptime Monitor and Webhook Inspector. Web, CLI and MCP share the same InsForge data; Meetings is web only.

## Stack

- **Web:** Next.js 16 (App Router, Server Components, Server Actions) + React 19 + strict TypeScript + Tailwind CSS 4 + shadcn/ui.
- **Backend:** InsForge (Postgres with RLS, auth, storage, realtime).
- **CLI:** `@codigoconelmer/forge-cli` (`forge-cli` binary) on the same InsForge project.
- **Approach:** browser-first, no Tauri, Rust or native IPC.

## Structure

```
apps/web        Next.js 16: routes in src/app, features in src/features
apps/cli        forge-cli: resources, ideas, projects and tickets
apps/mcp        Remote MCP: Dev Board tools
migrations      InsForge schema (tables, RLS, RPCs)
docs            Product, roadmap and ideas
specs           Feature specifications
```

Each feature in `apps/web/src/features/<feature>` owns its `components/`, `hooks/`, `schemas/`, `services/`, `types/`, `utils/` and `actions.ts` (Server Actions). Meetings is a private web tool for notes and decisions; Dev Board tickets can have a free-text assignee. Routes in `src/app` are thin and only compose features. Web tests live next to the module they cover; CLI tests are grouped by type in `apps/cli/tests/` (`schemas`, `services`, `lib`, `commands`).

## Commands

```bash
pnpm install       # Install dependencies
pnpm dev           # Web in development
pnpm build         # Build core, web and CLI (includes typecheck)
pnpm test          # Core, web, CLI and MCP tests (Vitest)
pnpm test:watch    # Core, web and CLI tests in watch mode
pnpm test:coverage # Core, web and CLI tests with V8 coverage
pnpm lint          # ESLint
pnpm format        # Prettier
pnpm doctor        # React Doctor (web)
```

To run a single web test: `pnpm --filter @forge/web exec vitest run --config tests.config.ts <path>`. For the CLI: `pnpm --filter ./apps/cli exec vitest run tests/<group>/<file>.test.ts`. Coverage reports are written to `apps/web/coverage/` and `apps/cli/coverage/`.

## Web tools

Dev Board, Meetings, Ideas, Notes, Resources, Webhook Inspector and Uptime Monitor.

## CLI

```bash
forge-cli init --from-web-env   # Configure against the InsForge project
forge-cli login --email "<email>"
forge-cli resource list --json
forge-cli bookmark list --json  # compatible alias for resource
forge-cli project list
forge-cli ticket list --project <id>
forge-cli idea list
forge-cli note list --q router
```

Session and configuration are stored in `~/.forge/` with `0600` permissions.

## Agent skills

Forge skills live in `skills/forge/` and can be installed in Claude Code, Cursor, Codex, OpenCode and Antigravity.

```bash
npx skills@latest add elmerjacobo97/forge
```

To install them inside a specific project:

```bash
git clone https://github.com/elmerjacobo97/forge.git ~/.forge
cd ~/my-project
~/.forge/scripts/install-to-agent.sh cursor
```

The argument is `claude`, `cursor`, `codex`, `antigravity` or `opencode`. Run it from the target project, not from Forge. With `claude` it creates symlinks in the project's `.claude/skills/`; with `codex` and `antigravity` it copies the skills and replaces the previous copy.

## Documentation

- `docs/product.md`: scope and principles.
- `docs/ROADMAP.md`: current status and next steps.
- `docs/IDEAS.md`: unprioritized ideas.
- [`docs/github-oauth-setup.md`](docs/github-oauth-setup.md): set up GitHub OAuth for Forge Web locally and in production.
- `AGENTS.md`: agent guidelines and repository conventions.
