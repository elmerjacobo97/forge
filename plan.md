# Migrar Forge de InsForge a Supabase

## Context
InsForge cierra su servicio alojado el **31-mar-2027**. Destino: proyecto Supabase **Forge** ya creado (`hacenycunvzfvvnqcvpo`, us-east-1, Postgres 17, plan Free, vacío). Objetivo: mismas funciones en web, CLI y MCP. Reemplaza el plan anterior de Neon.

A diferencia de Neon: se conservan el realtime del Dev Board, el uptime cada minuto, tus UUID y tu contraseña.

## Skills del proyecto y qué aplica cada una
Instaladas en `.agents/skills/` (enlazadas en `.claude/skills/`). Se usan las dos; cargarlas antes de ejecutar e incluirlas con `skills-lock.json` en el primer commit.

**`supabase`**
- Verificar contra changelog y docs actuales (`search_docs`) antes de implementar.
- Migraciones nuevas solo con `supabase migration new`; iterar con `execute_sql` / `supabase db query`, no con `apply_migration`.
- Descubrir comandos del CLI con `--help`.
- Checklist: `UPDATE` con `USING` y `WITH CHECK`; secret key nunca en `NEXT_PUBLIC_*`; no autorizar con `user_metadata`; versiones fijadas de `supabase-js` y `@supabase/ssr`.
- Correr advisors después de cada cambio de esquema.

**`supabase-postgres-best-practices`**
- `security-privileges`: permisos mínimos (migración de endurecimiento).
- `security-rls-performance`: `(select auth.uid())` en políticas; funciones `SECURITY DEFINER` con chequeo de `auth.uid()` y sin `EXECUTE` para quien no deba. Hay definer en 10 migraciones: auditar cada función; mover a esquema privado las que no sean RPC.
- `schema-foreign-key-indexes`: ejecutar su consulta de FK sin índice.
- `data-batch-inserts`: importar con `COPY ... FROM stdin`.
- `security-rls-basics` sugiere `force row level security`: **no** aplicarlo sin probar, porque las RPC `SECURITY DEFINER` dependen del comportamiento actual.

## Fase 1: esquema
- `supabase init` + `supabase link`; mover `migrations/*.sql` a `supabase/migrations/` (mismos nombres y orden) y aplicar con `supabase db push`.
- Compatibles tal cual: usan solo `auth.uid()`, `auth.users`, roles `anon`/`authenticated` y ninguna extensión.
- Única reescritura: `20260914025835_realtime-dev-board.sql`.
  - `realtime.publish(canal, evento, payload)` -> `realtime.send(payload, evento, canal, true)`.
  - Quitar `realtime.channels` y los `ALTER TABLE realtime.*` (el esquema `realtime` ya no se puede modificar, las políticas sí); política `SELECT` en `realtime.messages` para `authenticated` con `realtime.topic() = 'dev-board:' || auth.uid()`.
- Migración nueva de endurecimiento: Supabase concede `EXECUTE` y permisos de tabla a `anon` por defecto, así que `REVOKE ... FROM public` no basta. Revocar a `anon` y revisar las funciones `SECURITY DEFINER`.
  - En la misma migración, `GRANT` explícito a `service_role`: Supabase cambió en 2026 la exposición por defecto de tablas nuevas al Data API y el uptime y los webhooks no deben depender de ella.
- Pasar `get_advisors` (seguridad y rendimiento) y la consulta de FK sin índice; corregir en una migración lo que marquen (incluidas políticas con `auth.uid()` sin `select`).

## Fase 2: usuario y datos
- Crear solo tu usuario (`e81626a0…`, el único con datos) con `auth.admin.createUser`, conservando `id` y hash bcrypt (`id` y `password_hash`).
  - La referencia web no documenta esos dos campos: comprobarlo primero en los tipos de `supabase-js` y con la creación real. Si no los acepta, crear el usuario normal con contraseña nueva y reemplazar el UUID antiguo en el script de importación.
- Script `scripts/import-to-supabase.mjs`: del `.sql.gz` extrae solo los bloques `COPY public.*` a un `.sql` temporal fuera del repo; cargar con `psql` (`brew install libpq`) en una transacción con `session_replication_role = replica` para no disparar triggers.
- Antes de cargar, comparar columnas del dump con las del esquema nuevo.
- No migrar `cron.*`, `schedules.*`, `system.*` ni los otros 3 usuarios.

## Fase 3: código
**Core** (`packages/forge-core/src/client.ts`): `createForgeClient` con `@supabase/supabase-js` (`persistSession: false`, JWT en el header). En los `*-service.ts`: `client.database.from/rpc` -> `client.from/rpc`; ajustar los fakes de `tests/helpers/`.

**Web**
- `lib/insforge/` -> `lib/supabase/{browser,server,admin}.ts` con `@supabase/ssr`; admin con `SUPABASE_SECRET_KEY` (solo servidor).
- `proxy.ts`: renovar sesión y proteger rutas con `getClaims()`.
- `features/auth/actions.ts` y `api/auth/callback/route.ts`: `signInWithOAuth` / `exchangeCodeForSession`, conservando `safeRedirectPath` y el rechazo de email sin verificar. Borrar `api/auth/refresh`.
- `dev-board/hooks/use-board-realtime.ts`: canal privado `dev-board:<userId>`, `setAuth()` y eventos broadcast; `utils/board-realtime.ts` sigue parseando el mismo payload.
- `uptime-monitor/server/run-checks.ts` y `webhook-inspector/server/receive-webhook.ts`: solo cambia el cliente admin.

**CLI** (`apps/cli/src/insforge.ts` -> `supabase.ts`, config e `init --from-web-env`): `signInWithPassword` y `refreshSession`.

**MCP** (`forge-session.ts`, `wrangler.jsonc`, `env.ts`): vars `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY`. MCP necesita **su propia sesión**: los refresh tokens de Supabase rotan, y compartir el del CLI (como hoy) puede revocar ambos.

**Env**: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `CRON_TOKEN`.

**Docs**: `CLAUDE.md`, `AGENTS.md`, `docs/github-oauth-setup.md`, `docs/mcp-remote-setup.md`, README del uptime. Quitar `@insforge/*`. `graphify update .`

## Tareas tuyas en el dashboard
- Copiar la secret key y la contraseña de la base (no por el chat).
- Auth: desactivar registro de nuevos usuarios; Site URL y redirect `.../api/auth/callback` (prod y localhost).
- GitHub provider: OAuth app con callback `https://hacenycunvzfvvnqcvpo.supabase.co/auth/v1/callback`.

## Fase 4: corte
1. Dejar de escribir en Forge y desactivar el schedule de InsForge.
2. Backup **nuevo** e importación.
3. Env en el hosting, secrets del Worker, desplegar web y MCP, publicar CLI.
4. Programar uptime: `pg_cron` + `pg_net` cada minuto a `https://forge.elmerjacobo.dev/api/uptime/run`, con `CRON_TOKEN` en Vault; añadir job que purgue `cron.job_run_details` (en InsForge acumuló 202 mil filas).
5. Mantener InsForge intacto un par de semanas.

## Límites del plan Free
- 500 MB de base de datos (tus datos ocupan muy poco).
- Se pausa tras 7 días con poca actividad.
- Sin backups descargables: hacer un `supabase db dump` periódico.
- `gastly` y `Forge` son tus 2 proyectos activos.

## Verificación
- `pnpm test`, `pnpm lint`, `pnpm build`.
- Conteos iguales al dump: tickets 102, events 421, comments 151, time_entries 99, resources 30, projects 6, journal 7.
- RLS: `anon` y un segundo usuario de prueba no leen ni ejecutan nada ajeno (luego borrarlo).
- App: login password y GitHub, mover ticket y verlo en otra pestaña (realtime), webhook, uptime.
- CLI y MCP: listar y crear ticket, repetir pasada 1 h (renovación).
- Antes del corte: confirmar en InsForge por qué `uptime_checks` salió con 0 filas.
