# Forge Coding Standards

Project-specific judgement calls for review and `/spec-verify`. Mechanical checks (lint, typechecking) are enforced by ESLint and TypeScript through `pnpm check` and are not repeated here.

Formatting follows Prettier. **Target:** `pnpm format:check` passes; today it fails on existing files and is not part of `pnpm check`. Format the files you touch.

## Workspace & Module Boundaries

- **Thin routes (`apps/web/src/app`):** Route files (`page.tsx`, `loading.tsx`, `error.tsx`) only compose `RouteLoading`, `RouteError`, and feature entry components. Business logic, services, schemas, and UI live under `apps/web/src/features/<feature>/`.
- **Feature ownership:** Only the owning feature writes to its tables. Views that aggregate several features (`today`, `search`, the `work-log` weekly report, `dev-board` analytics) may read another feature's tables from a server-only service. Prefer an exported service function of the owning feature when one already returns the data.
- **Shared core (`packages/forge-core`):** Keep `packages/forge-core` free of `node:*` imports so Cloudflare Workers (`apps/mcp`) and CLI (`apps/cli`) can share it cleanly. Local filesystem/session handling stays in `apps/cli`.
- **Shared data logic goes in core:** Schemas, row mapping, and queries that web shares with CLI or MCP live in `@forge/core`; the web service wraps them with the server client, as `posts/services/posts-service.ts` does. **Target:** `dev-board`, `notes`, `resources`, and `work-log` still keep their own copy in web — migrate in a spec.
- **Single source of truth for domain constants & calculations:** Import enums, labels, presets, and shared aggregations (e.g. `PRIORITIES`, `PROJECT_STATUSES`, `WORK_LOG_DURATION_PRESETS`, `sumWeeklyTicketElapsedMs`) from the owning feature instead of redeclaring them.

## Server, Client & Actions (`apps/web`)

- **Server-only services:** Data-access services in `apps/web/src/features/*/services/` must start with `import "server-only";`. When they query Supabase directly instead of delegating to `@forge/core`, they validate rows with Zod and throw a normalized `Error` via a local `failure(error, fallback)` helper.
- **Server Actions (`actions.ts`):** Always re-check auth (`getCurrentUser()`), validate inputs with Zod before calling services, return `{ ok: true, data? } | { ok: false, message }`, and call `revalidatePath(...)` for every affected route (including `/today` when tickets, projects, or work logs mutate).
- **Client mutation safety:** Client forms invoking Server Actions inside `startTransition` must guard against rapid duplicate submits (e.g. `useRef` lock), wrap the `await` in `try/catch` to surface network/unexpected rejections via inline `role="alert"` and `toast.error`, and preserve user input on failure.
- **Effect & timer cleanup:** Any `setTimeout` or subscription created in a client component must be cleared in a `useEffect` cleanup.

## Dates, Timezones & Security Hygiene

- **UTC consistency:** Persisted timestamps are ISO-8601 UTC. Date-key comparisons (`YYYY-MM-DD`) and week bounds must use UTC helpers from `apps/web/src/features/work-log/utils/week.ts` (`formatUtcDate`, `parseWeekStart`, `getWeekBounds`) — never mix local `Date#getFullYear/getMonth/getDate` with `.slice(0, 10)` on UTC ISO strings.
- **External URLs:** Validate user- or DB-supplied external URLs (such as `prUrl`) against `/^https?:\/\//i` before rendering `<a href>`.
- **Auth redirects:** Route all post-login redirects through `safeRedirectPath()` (`apps/web/src/features/auth/oauth.ts`) and keep authenticated route prefixes registered in `apps/web/src/proxy.ts`.

## Tests

- **No live Supabase:** Every test mocks Supabase clients or service modules.
- **Colocation & environments:** Web tests sit next to the file under test; DOM tests declare `// @vitest-environment jsdom` on line 1.
- **Adversarial coverage:** Cover error paths (Supabase failures, rejected Server Actions, clipboard/IO errors), empty states, boundary values, and ordering/tie-break rules—not only the happy path.
