# SPEC 32 — Registro manual e historial editable de tiempo en tickets

> **Estado:** Implementado  
> **Depende de:** SPEC 19 — Ajuste de tiempo de tickets · SPEC 20 — Ajuste de tiempo en CLI · SPEC 29 — Ajuste de tiempo flexible con el timer corriendo
> **Fecha:** 2026-12-14
> **Objetivo:** Permitir registrar sesiones manuales de tiempo (con fecha opcional) y ver, editar o eliminar cualquier sesión registrada de un ticket en Web, CLI y MCP con una experiencia clara y sin bloqueos desde `0m`.

## Alcance

**Incluye:**

- **RPC en Supabase (`adjust_dev_board_ticket_time`):**
  - Nuevas acciones `add_entry` (registrar sesión manual con duración y `ended_at` opcional, en cualquier columna e incluso desde `0m`), `update_entry` (editar duración de cualquier sesión por `p_entry_id`) y `delete_entry` (eliminar cualquier sesión por `p_entry_id`).
  - Flexibilizar `set_last_duration` y `update_entry`: si `started_at + nueva_duración` supera `now`, `ended_at` se clampa a `now` y `started_at` retrocede según la duración pedida (misma regla que `stop_with_duration` en SPEC 29).
  - Si `update_entry` recibe duración `0`, elimina la sesión y recalcula `total_elapsed_ms`.
  - Mantener intactas las acciones existentes (`stop_at`, `stop_with_duration`, `set_last_duration`, `delete_last`, `set_total`) y los comentarios de auditoría en `dev_board_ticket_comments`.
- **`packages/forge-core`:**
  - Tipo `TicketTimeEntry` y método `listTimeEntries(ticketId)` en `dev-board-service.ts` (ordenado `started_at DESC, id DESC`).
  - Extender `TicketTimeAdjustInput` y `ticket-schema.ts` con `add` (con `endedAt` opcional), `updateEntry` (`entryId`, `durationMs`) y `deleteEntry` (`entryId`).
- **Web (`apps/web/src/features/dev-board/`):**
  - Server Action `getTimeEntriesAction(ticketId)` que reemplaza la lectura limitada a una sola fila y carga todas las sesiones del ticket.
  - Rediseño UX de `TicketTimeDialog` usando componentes shadcn/ui existentes (`Tabs`, `Popover` + `Calendar`, `Badge`, `ScrollArea`, `Empty`, `Skeleton`):
    - Encabezado claro con título del ticket, `Badge` del tiempo total actual y estado `Running` si el timer está activo.
    - Pestaña principal contextual: **Active timer** (cuando el timer corre, conserva el flujo de SPEC 29) o **Log time** (cuando no corre, permite cargar tiempo manual desde `0m` con presets rápidos `15m`, `30m`, `1h`, `2h`, inputs de horas/minutos, selector de fecha opcional con `Popover` + `Calendar` por defecto en *Today* y sin fechas futuras, más preview legible del nuevo total).
    - Pestaña **History (`N`)**: lista desplazable (`ScrollArea`) de todas las sesiones con fecha/horario legible, duración, edición inline de duración y borrado con confirmación en 2 pasos; estado vacío limpio (`Empty`) con CTA directo a registrar tiempo si hay `0` sesiones.
    - Cuando el timer está corriendo, acceso también a **Log time** / **History** desde las pestañas sin perder el foco en la sesión activa.
    - Microcopys y toasts descriptivos consistentes con la UI actual (*"Time logged."*, *"Session updated."*, *"Session removed."*).
- **CLI (`apps/cli`):**
  - Nuevo subcomando `forge-cli ticket time-entries <id>` para listar sesiones con su `entryId`, fecha y duración.
  - Nuevas opciones en `forge-cli ticket adjust-time <id>`: `--add <duration>` (con `--date <YYYY-MM-DD>` opcional), `--update-entry <entryId> <duration>` (o `--entry-id <uuid> --set <duration>`), y `--delete-entry <entryId>`.
- **MCP (`apps/mcp`):**
  - Nueva tool `forge_list_ticket_time_entries` (`ticketId`).
  - Extender `forge_adjust_ticket_time` con `add` (+ `date`/`endedAt` opcional), `updateEntry` y `deleteEntry`, y actualizar `apps/mcp/README.md` y skill `forge-tickets`.
- **Tests** en core, web, CLI y MCP sobre los seams acordados.

**Fuera de alcance (para specs futuras):**

- Selector de hora exacta de inicio y fin (`HH:mm` a `HH:mm`) para sesiones manuales.
- Validación o bloqueo de solapamiento entre sesiones de tiempo.
- Notas o descripción individual por sesión de tiempo (`dev_board_time_entries` no agrega columnas nuevas).
- Work Log fuera de tickets (reuniones, revisiones, etc. — corresponde a la Fase 2 del plan en `docs/daily-workspace-plan.md`).
- Paginación de sesiones por ticket (un ticket personal rara vez supera decenas de sesiones; se trae un límite razonable en una sola consulta).

## Arquitectura y flujo

```mermaid
flowchart LR
  Web["Web: TicketTimeDialog (Tabs + Calendar)"] --> Actions["dev-board/actions.ts (Server Actions)"]
  CLI["CLI: forge-cli ticket"] --> Core["packages/forge-core (dev-board-service)"]
  MCP["MCP: apps/mcp (tools.ts)"] --> Core

  Actions --> WebSvc["web dev-board-service.ts"]
  WebSvc --> Read["SELECT dev_board_time_entries (DESC)"]
  WebSvc --> RPC["RPC: adjust_dev_board_ticket_time()"]
  Core --> Read
  Core --> RPC

  RPC --> DB["Supabase: time_entries + tickets + comments"]
  DB -->|Realtime + return Ticket| Web
```

Resumen del flujo:
1. **Lectura de historial:** Web (`getTimeEntriesAction`), CLI (`ticket time-entries`) y MCP (`forge_list_ticket_time_entries`) consultan `dev_board_time_entries` filtrado por `ticket_id` (con RLS) y ordenado de la sesión más reciente a la más antigua.
2. **Mutaciones atómicas:** Todas las escrituras (`add_entry`, `update_entry`, `delete_entry` más las existentes de SPEC 19/29) pasan por el mismo RPC `adjust_dev_board_ticket_time`, que actualiza `dev_board_time_entries`, recalcula `dev_board_tickets.total_elapsed_ms` y registra el comentario de auditoría en una sola transacción.
3. **Actualización en vivo:** El RPC retorna el `Ticket` actualizado para refrescar el estado local inmediatamente y los cambios hechos por CLI/MCP se propagan al tablero vía Supabase Realtime.

## Modelo de datos

No se crean tablas nuevas ni se modifican columnas ni políticas RLS de `dev_board_time_entries` o `dev_board_tickets`.

### Migración Supabase

Nueva migración: `supabase/migrations/<timestamp>_flexible-manual-ticket-time.sql`.

Debido a que Postgres crea sobrecargas si cambia la firma, la migración elimina la firma anterior de 4 parámetros y crea la nueva versión de 5 parámetros (todos opcionales salvo `p_ticket_id` y `p_action`, manteniendo compatibilidad con llamadas nombradas existentes):

```sql
DROP FUNCTION IF EXISTS public.adjust_dev_board_ticket_time(UUID, TEXT, TIMESTAMPTZ, BIGINT);

CREATE FUNCTION public.adjust_dev_board_ticket_time(
  p_ticket_id UUID,
  p_action TEXT,
  p_ended_at TIMESTAMPTZ DEFAULT NULL,
  p_duration_ms BIGINT DEFAULT NULL,
  p_entry_id UUID DEFAULT NULL
)
RETURNS public.dev_board_tickets
```

Acciones soportadas en el RPC (se mantienen `stop_at`, `stop_with_duration`, `set_last_duration`, `delete_last`, `set_total`):

- `add_entry`:
  - Requiere `p_duration_ms > 0`. Funciona en cualquier columna (incluso con `total_elapsed_ms = 0` o timer pausado/activo).
  - `p_ended_at` opcional (default `clock_timestamp()`); rechaza si `p_ended_at > now + interval '1 minute'`. Se clampa a `LEAST(p_ended_at, v_now)`.
  - `started_at := v_ended_at - (p_duration_ms || ' milliseconds')::INTERVAL`.
  - Inserta en `dev_board_time_entries`, recalcula `total_elapsed_ms = COALESCE(SUM(duration_ms), 0)` y registra comentario `Time logged: <duración>`.
- `update_entry`:
  - Requiere `p_entry_id` perteneciente a `p_ticket_id` y `p_duration_ms >= 0`.
  - Si `p_duration_ms = 0`, elimina la fila y registra `Timer adjusted: <antes> → removed`.
  - Si `p_duration_ms > 0`, calcula `v_ended_at := v_entry.started_at + p_duration_ms`. Si `v_ended_at > v_now`, clampa `v_ended_at := v_now` y retrocede `v_started_at := v_now - p_duration_ms`. Recalcula `total_elapsed_ms` y registra `Timer adjusted: <antes> → <después>`.
- `set_last_duration` (actualizado):
  - Si `v_entry.started_at + p_duration_ms > v_now`, clampa `ended_at` a `v_now` y retrocede `started_at` en lugar de fallar con `Duration ends in the future`.
- `delete_entry`:
  - Requiere `p_entry_id` perteneciente a `p_ticket_id`. Elimina la fila, recalcula `total_elapsed_ms` y registra `Timer adjusted: <antes> → removed`.

### Tipos en `packages/forge-core/src/types.ts`

```ts
export interface TicketTimeEntry {
  id: string;
  ticketId: string;
  startedAt: string;
  endedAt: string;
  durationMs: number;
}

export type TicketTimeAdjustInput =
  | { id: string; set: number }
  | { id: string; setTotal: number }
  | { id: string; removeLast: true }
  | { id: string; stopAt: string }
  | { id: string; stopWith: number }
  | { id: string; add: number; endedAt?: string }
  | { id: string; updateEntry: { entryId: string; durationMs: number } }
  | { id: string; deleteEntry: string };
```

### Contrato Web (`apps/web/src/features/dev-board/schemas/ticket.ts`)

Se extiende la unión discriminada `ticketTimeAdjustSchema` con:

```ts
| { ticketId: string; action: "add_entry"; durationMs: number; endedAt?: string }
| { ticketId: string; action: "update_entry"; entryId: string; durationMs: number }
| { ticketId: string; action: "delete_entry"; entryId: string }
```

Convenciones:
- `endedAt` en `add_entry` es ISO-8601. Cuando el usuario elige una fecha pasada (`YYYY-MM-DD`) en Web/CLI/MCP, el cliente convierte esa fecha al final de ese día local (`23:59:59`) antes de enviarla; si elige hoy o no pasa fecha, se omite `endedAt` para que el RPC use `clock_timestamp()`.
- `listTimeEntries(ticketId)` retorna las filas ordenadas por `started_at DESC, id DESC` (límite de seguridad: 200 filas).

## Plan de implementación

### Grupo 1 — Migración Supabase y `packages/forge-core`

- [x] 1.1 Crear `supabase/migrations/<timestamp>_flexible-manual-ticket-time.sql`: reemplazar `adjust_dev_board_ticket_time` (drop de la firma de 4 params + creación con `p_entry_id UUID DEFAULT NULL`), añadir acciones `add_entry`, `update_entry` y `delete_entry`, actualizar `set_last_duration` con la regla de retroceder `started_at` si excede `now`, y reaplicar `REVOKE`/`GRANT` a `authenticated`.
- [x] 1.2 Añadir `TicketTimeEntry` y extender `TicketTimeAdjustInput` en `packages/forge-core/src/types.ts` (y exportar en `index.ts`).
- [x] 1.3 Extender `packages/forge-core/src/ticket-schema.ts` para validar `add` (+ `endedAt` opcional ISO o `date` `YYYY-MM-DD`), `updateEntry` (`entryId`, `durationMs >= 0`) y `deleteEntry` (`entryId`), manteniendo la regla de exactamente una acción por llamada.
- [x] 1.4 Añadir `listTimeEntries(ticketId)` y mapear las nuevas acciones al RPC en `packages/forge-core/src/dev-board-service.ts`.
- [x] 1.5 Añadir tests en `packages/forge-core/tests/` cubriendo validación de schema, `listTimeEntries` y llamadas RPC de `add_entry`, `update_entry` y `delete_entry`.

### Grupo 2 — Capa de servidor Web (schemas, servicio y Server Actions)

- [x] 2.1 Extender `ticketTimeAdjustSchema` y añadir `manualTimeFormSchema` en `apps/web/src/features/dev-board/schemas/ticket.ts` (duración > 0 para `add_entry`, fecha no futura, UUID válido para `entryId`).
- [x] 2.2 Añadir `listTimeEntries(ticketId)` y pasar `p_entry_id` en `adjustTicketTime` dentro de `apps/web/src/features/dev-board/services/dev-board-service.ts`.
- [x] 2.3 Añadir `getTimeEntriesAction(ticketId)` en `apps/web/src/features/dev-board/actions.ts` y mantener `getLastTimeEntryAction` solo si sigue en uso o retirarlo una vez migrado el diálogo.
- [x] 2.4 Actualizar `apps/web/src/features/dev-board/actions.test.ts` y `services/dev-board-service.test.ts` para las nuevas acciones y listado de sesiones.

### Grupo 3 — Rediseño UX de `TicketTimeDialog` con shadcn/ui

- [x] 3.1 Reemplazar `use-last-time-entry.ts` por `apps/web/src/features/dev-board/hooks/use-time-entries.ts` para cargar, refrescar y manejar estados de carga/error del historial de sesiones del ticket.
- [x] 3.2 Crear utilidades puras en `apps/web/src/features/dev-board/utils/ticket-time-form.ts` para resolver `endedAt` a partir de fecha opcional (`YYYY-MM-DD` → fin del día local o `undefined` si es hoy), presets (`15m`, `30m`, `1h`, `2h`) y preview del nuevo total.
- [x] 3.3 Construir el componente de pestaña **Log time** (`ticket-time-log-form.tsx`) con inputs de horas/minutos, presets rápidos, selector de fecha opcional (`Popover` + `Calendar` de shadcn/ui bloqueando fechas futuras) y preview claro del tiempo resultante.
- [x] 3.4 Construir el componente de pestaña **History** (`ticket-time-history.tsx`) con `ScrollArea`, filas legibles (fecha/rango + duración), edición inline de duración, confirmación de borrado en 2 pasos y estado vacío (`Empty`) con botón directo a **Log time**.
- [x] 3.5 Integrar la nueva estructura con `Tabs` y `Badge` (total + estado `Running`) en `apps/web/src/features/dev-board/components/ticket-time-dialog.tsx`, conservando el flujo de timer activo (SPEC 29) y el fallback de `set_total` para tickets legacy sin sesiones.
- [x] 3.6 Actualizar y ampliar `apps/web/src/features/dev-board/components/ticket-time-dialog.test.tsx` (ticket en `0m`, agregar sesión con fecha pasada, editar sesión intermedia, borrar sesión, timer corriendo, y error de servidor).

### Grupo 4 — CLI (`apps/cli`)

- [x] 4.1 Añadir el subcomando `forge-cli ticket time-entries <id>` en `apps/cli/src/commands/ticket.ts` y su formateador tabular/JSON en `apps/cli/src/format.ts`.
- [x] 4.2 Añadir las opciones `--add <duration>` (con `--date <YYYY-MM-DD>` opcional), `--update-entry <entryId> <duration>` (o `--entry-id <uuid>` + `--set <duration>`) y `--delete-entry <entryId>` a `forge-cli ticket adjust-time` y actualizar la ayuda del comando.
- [x] 4.3 Añadir tests en `apps/cli/tests/` para parseo de flags y ejecución de `time-entries` y `adjust-time`.

### Grupo 5 — MCP remoto (`apps/mcp`) y skill

- [x] 5.1 Añadir el schema `listTicketTimeEntriesInput` y extender `adjustTicketTimeInput` (`add`, `date`/`endedAt`, `updateEntry`, `deleteEntry`) en `apps/mcp/src/tool-schemas.ts`.
- [x] 5.2 Implementar `listTicketTimeEntries` y actualizar `adjustTicketTime` en `apps/mcp/src/tools.ts`, y registrar `forge_list_ticket_time_entries` en `apps/mcp/src/index.ts`.
- [x] 5.3 Actualizar mocks y tests en `apps/mcp/tests/`, documentar en `apps/mcp/README.md` y actualizar la skill `skills/forge/forge-tickets/SKILL.md`.

## Criterios de aceptación

**Testing seams:**
- `packages/forge-core`: `parseTicketTimeAdjustInput()` + `devBoardService.adjustTicketTime()` / `listTimeEntries()` — valida esquemas, exclusividad de acciones, fechas y mapeo de argumentos al RPC; no ejecuta SQL real en Postgres.
- `apps/web`: `adjustTicketTimeAction` / `getTimeEntriesAction` + `TicketTimeDialog` (`jsdom`) — valida auth/Zod, estados de `0m`/running/historial, interacción de tabs, edición inline y borrado en 2 pasos; no ejecuta Supabase ni drag & drop del tablero.
- `apps/cli` y `apps/mcp`: parsers y handlers de `ticket time-entries`, `ticket adjust-time`, `forge_list_ticket_time_entries` y `forge_adjust_ticket_time` con servicios mockeados.

- [x] WHEN se abre "Adjust time" en un ticket con `0m` (en cualquier columna, p. ej. `todo` o `done`) THEN el diálogo abre directamente en la pestaña **Log time** (no muestra un estado bloqueado de solo "Close") y permite guardar una sesión manual.
- [ ] Al registrar una sesión manual con duración `45m` sin cambiar fecha (default *Today*), se crea una fila en `dev_board_time_entries` terminando en `now`, `total_elapsed_ms` suma `45m` y se crea el comentario `Time logged: 45m`.
- [ ] Al registrar una sesión manual seleccionando una fecha pasada (p. ej. ayer), `ended_at` queda en esa fecha y las gráficas de analytics contabilizan esos minutos en el día elegido.
- [ ] El selector de fecha en Web y las validaciones de RPC/CLI/MCP rechazan fechas futuras y duraciones `<= 0` en `add_entry`, mostrando un mensaje de error claro sin cerrar el diálogo.
- [x] En la pestaña **History (`N`)**, se listan todas las sesiones del ticket ordenadas de más reciente a más antigua con fecha/horario legible y duración.
- [ ] Editar la duración de una sesión intermedia en **History** actualiza esa fila por `entryId`, recalcula `total_elapsed_ms` con la suma exacta de sesiones y agrega el comentario `Timer adjusted: <antes> → <después>`.
- [ ] WHEN se alarga una sesión recién terminada más allá de `now` (tanto en `update_entry` como en `set_last_duration`) THEN el RPC clampa `ended_at` a `now` y retrocede `started_at` en lugar de fallar con `Duration ends in the future`.
- [ ] Eliminar cualquier sesión en **History** pide confirmación en 2 pasos, borra esa fila específica, recalcula `total_elapsed_ms` y actualiza el contador `History (N)` sin recargar la página.
- [x] WHEN el ticket tiene el timer corriendo THEN el diálogo abre en **Active timer** manteniendo intacto el flujo de SPEC 29 (`stop_at` / `stop_with_duration`) y muestra el badge `Running`, permitiendo además consultar **History** o **Log time** desde las pestañas.
- [x] WHEN `adjustTicketTimeAction` devuelve error de servidor THEN el diálogo muestra toast de error y mantiene los valores ingresados para que el usuario no pierda lo escrito.
- [x] `forge-cli ticket time-entries <id>` lista las sesiones con su `entryId`, y `forge-cli ticket adjust-time <id>` acepta `--add` (+ `--date`), `--update-entry` y `--delete-entry` preservando los flags previos.
- [x] `forge_list_ticket_time_entries` y `forge_adjust_ticket_time` en `apps/mcp` exponen las mismas operaciones con validación estricta y mensajes de error claros.
- [x] `pnpm build`, `pnpm test`, `pnpm lint` y `pnpm --filter @forge/mcp typecheck` pasan sin errores.

## Decisiones

- **Sí:** extender el RPC existente `adjust_dev_board_ticket_time` añadiendo `p_entry_id UUID DEFAULT NULL` (haciendo `DROP FUNCTION` de la firma de 4 parámetros en la migración para evitar sobrecargas ambiguas en Postgres). **No:** crear un segundo RPC separado (`manage_ticket_time_entry`), porque mantiene toda la lógica de lock `FOR UPDATE`, recálculo de `total_elapsed_ms` y auditoría en un solo lugar.
- **Sí:** alargar una sesión existente (`update_entry` y `set_last_duration`) moviendo `started_at` hacia atrás si `ended_at` pasaría de `now`. **No:** seguir rechazando con `Duration ends in the future`, que rompía el caso común de corregir una sesión recién pausada.
- **Sí:** fecha opcional (`YYYY-MM-DD`, default hoy/ahora) al añadir sesiones manuales, usando `Popover` + `Calendar` de shadcn/ui. **No:** selector completo de hora inicio/fin (`HH:mm`–`HH:mm`), porque añade fricción innecesaria para el uso diario.
- **Sí:** rediseñar `TicketTimeDialog` con `Tabs` (`Active timer` / `Log time` + `History (N)`), `Badge`, `ScrollArea` y `Empty` de shadcn/ui ya instalados. **No:** apilar formularios en una sola columna larga ni añadir nuevas dependencias de UI.
- **Sí:** paridad completa en Supabase, `forge-core`, Web, CLI y MCP desde el inicio. **No:** dejar CLI y MCP para después, porque los agentes son usuarios diarios del Dev Board.
- **Sí:** aceptar solapamiento entre sesiones, coherente con SPEC 29. **No:** validar colisiones contra sesiones vecinas, por complejidad y fricción al cargar tiempo retroactivo.
- **No:** agregar notas por sesión ni cambiar el esquema de `dev_board_time_entries`; el comentario automático en `dev_board_ticket_comments` cubre la auditoría sin migraciones de tabla.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Sobrecarga ambigua en Postgres al cambiar de 4 a 5 parámetros en `adjust_dev_board_ticket_time` | La migración ejecuta `DROP FUNCTION IF EXISTS` de la firma de 4 parámetros antes de crear la de 5 con `DEFAULT NULL`, evitando llamadas ambiguas. |
| Desfase de zona horaria al elegir una fecha pasada (`YYYY-MM-DD`) en Web/CLI/MCP | El cliente resuelve la fecha elegida en hora local (`23:59:59` local → ISO con offset) para que `ended_at` y `started_at` caigan en el día esperado por el usuario. |
| Solapamiento entre sesiones inflando el total del día en analytics | El comentario automático de auditoría y la lista visible en **History** permiten detectar y corregir o borrar cualquier sesión duplicada al instante. |
| Regresión en el flujo del timer corriendo (SPEC 29) al rediseñar el diálogo | Cuando el timer está activo, la pestaña inicial sigue siendo **Active timer** con el mismo contrato (`stop_at` / `stop_with_duration`) y sus tests dedicados. |

## Qué **no** está en esta spec

- Selector de hora exacta de inicio y fin (`HH:mm` a `HH:mm`) para sesiones manuales.
- Detección o bloqueo de solapamiento entre sesiones.
- Notas o descripción individual por sesión de tiempo.
- Work Log independiente de tickets (reuniones, revisiones, soporte — corresponde a la Fase 2 del plan diario).
- Paginación de sesiones por ticket.

Cada uno de estos puntos, si se implementa más adelante, irá en su propia spec.
