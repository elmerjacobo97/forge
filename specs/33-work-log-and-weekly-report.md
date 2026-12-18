# SPEC 33 — Work Log y Reporte Semanal

> **Estado:** Implementada  
> **Depende de:** SPEC 04 — Proyectos del Dev Board · SPEC 18 — Servidor MCP remoto · SPEC 31 — Notes · SPEC 32 — Registro manual e historial editable de tiempo en tickets  
> **Fecha:** 2026-12-17  
> **Objetivo:** Registrar actividades fuera de tickets (reuniones, revisiones, soporte e hitos) en Supabase con captura rápida en Web, CLI y MCP, integrándolas en el Reporte Semanal y en la analítica de tiempo por proyecto.

## Alcance

**Incluye:**

- **Base de datos (`supabase/migrations/`):**
  - Nueva tabla `public.work_logs` con RLS por usuario (`user_id = auth.uid()`), índices por fecha y proyecto, trigger `updated_at`, protección contra cambio de `user_id` y FK opcional `project_id` a `public.dev_board_projects` (`ON DELETE SET NULL`).
  - Campos: `summary`, `kind` (`meeting | review | support | milestone | other`), `project_id` (opcional), `duration_minutes` (opcional), `participants` (`TEXT[]` normalizado), `notes` (markdown opcional) y `occurred_at` (sin fechas futuras).
- **Core (`packages/forge-core`):**
  - Schemas Zod (`work-log-schema.ts`), tipos (`WorkLog`, `WorkLogKind`, `WorkLogCreateInput`, `WorkLogUpdateInput`, `WorkLogListOptions`) y servicio `createWorkLogsService` (`list`, `get`, `create`, `update`, `delete`) reutilizando `normalizeTags` para `participants`.
  - Extensión de `activity-service.ts` y `report-helpers.ts` para incluir `workLogs` dentro de la misma ventana temporal y filtro de proyecto que los tickets.
- **Web (`apps/web`):**
  - Nueva herramienta `/work-log` (`Work Log` en `apps/web/src/lib/tools.ts`, sidebar y `CommandPalette`) en `apps/web/src/features/work-log/`:
    - Navegación semanal por defecto en **Esta semana (Lunes–Domingo)** con botones de semana anterior/siguiente.
    - Pestaña **Entries**: lista de entradas de la semana con filtros (`kind`, `projectId`, `participant`), creación, edición y borrado.
    - Pestaña **Weekly Summary**: vista combinada de tickets activos/completados + `work_logs` de la semana agrupados por proyecto y tipo, con botón **Copy Markdown** (incluyendo duraciones cuando existan).
  - **Captura rápida global:** diálogo accesible desde un botón en la barra superior, el atajo `Cmd+Shift+L` (documentado en `keyboard-shortcuts.tsx`) y la acción *"Log work"* en `CommandPalette`, pensada para registrar una entrada en segundos (presets rápidos `15m`, `30m`, `1h`).
  - **Analytics por proyecto (`/dev-board/[projectId]/analytics`):** extender `dev-board-analytics-service.ts` y los componentes de Analytics para incluir el tiempo de `work_logs` con `project_id` y `duration_minutes`, desglosado frente al tiempo de desarrollo (tickets), sin alterar el cálculo de *cycle time* ni *throughput*.
- **CLI (`apps/cli`):**
  - Nuevo comando `forge-cli log` con subcomandos `list`, `get`, `add`, `update`, `delete` (soporte de `--kind`, `--project`, `--duration`, `--participants` / `--add-participants` / `--remove-participants`, `--notes`, `--at`, `--from`, `--to`).
  - Extender `forge-cli ticket report` para incluir `workLogs` en el resumen y en `--json`.
- **MCP (`apps/mcp`) y skills:**
  - Nuevas tools: `forge_list_work_logs`, `forge_create_work_log`, `forge_update_work_log`, `forge_delete_work_log`.
  - Extender `forge_activity_report` para devolver `workLogs` junto a `tickets` en la misma respuesta.
  - Actualizar `apps/mcp/README.md` y el skill `skills/forge/forge-weekly/SKILL.md` (más documentación de uso del Work Log).
- **Tests** en `forge-core`, `apps/web`, `apps/cli` y `apps/mcp` sobre los *testing seams* acordados.

**Fuera de alcance (para specs futuras):**

- Grabación o transcripción de audio/video dentro de Forge (el texto resumido de llamadas se ingresa por MCP/CLI o en `notes`).
- Chat o generación de resúmenes con IA dentro de la interfaz web (flujo *MCP-first*).
- Calendario mensual/semanal formal o sincronización con Google Calendar / Zoom / Slack.
- Analítica global cross-project o de `work_logs` sin proyecto (`project_id = null` solo aparece en `/work-log` y en el Reporte Semanal).
- Relación directa de un `work_log` con un ticket individual (la relación es únicamente a nivel de proyecto).
- Soporte de Supabase Realtime para `work_logs` (las mutaciones web revalidan vía Server Actions; suficiente para uso personal).
- Exportación a CSV/PDF o vista "Hoy" (`/today`, corresponde a Fase 4).

## Arquitectura y flujo

```mermaid
flowchart LR
  WebQuick["Web: QuickLogDialog + /work-log"] --> WebAct["work-log/actions.ts (Server Actions)"]
  WebAn["Web: /dev-board/[projectId]/analytics"] --> AnSvc["dev-board-analytics-service.ts"]
  CLI["CLI: forge-cli log / ticket report"] --> Core["packages/forge-core (work-logs + activity)"]
  MCP["MCP: apps/mcp/src/tools.ts"] --> Core

  WebAct --> WebSvc["work-log-service.ts"]
  WebSvc --> DB["Supabase: public.work_logs (RLS)"]
  AnSvc --> DB
  Core --> DB
  Core --> DevDB["Supabase: dev_board_*"]
```

Resumen del flujo:
1. **Captura y CRUD:** Web (`QuickLogDialog` y `/work-log` vía Server Actions), CLI (`forge-cli log`) y MCP (`forge_*_work_log`) validan con Zod y escriben sobre `public.work_logs` protegido por RLS por usuario.
2. **Reporte Semanal unificado:** `activity-service.ts` y `report-helpers.ts` consultan eventos/comentarios de Dev Board y `work_logs` dentro de la misma ventana temporal (y proyecto opcional) para alimentar `forge_activity_report`, `forge-cli ticket report` y la pestaña **Weekly Summary** en `/work-log`.
3. **Analytics por proyecto:** `dev-board-analytics-service.ts` suma los `work_logs` con `project_id` y `duration_minutes` en el rango elegido para mostrar el desglose de tiempo de desarrollo (tickets) frente a reuniones/gestión (`work_logs`).

## Modelo de datos

### Migración Supabase

Nueva migración: `supabase/migrations/<timestamp>_work-logs.sql`.

```sql
CREATE TABLE IF NOT EXISTS public.work_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  project_id UUID NULL REFERENCES public.dev_board_projects(id) ON DELETE SET NULL,
  summary TEXT NOT NULL CHECK (char_length(trim(summary)) BETWEEN 2 AND 240),
  kind TEXT NOT NULL DEFAULT 'other'
    CHECK (kind IN ('meeting', 'review', 'support', 'milestone', 'other')),
  duration_minutes INTEGER NULL CHECK (duration_minutes IS NULL OR (duration_minutes > 0 AND duration_minutes <= 1440)),
  participants TEXT[] NOT NULL DEFAULT '{}',
  notes TEXT NULL CHECK (notes IS NULL OR char_length(notes) <= 20000),
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS work_logs_user_id_occurred_at_idx
  ON public.work_logs (user_id, occurred_at DESC);

CREATE INDEX IF NOT EXISTS work_logs_user_id_project_id_occurred_at_idx
  ON public.work_logs (user_id, project_id, occurred_at DESC);
```

Igual que `public.notes` (`20261016125500_notes.sql`):
- Triggers `work_logs_updated_at` (`system.update_updated_at()`) y `work_logs_prevent_user_change` (`public.prevent_user_id_change()`).
- RLS habilitado con cuatro políticas `work_logs_{select,insert,update,delete}_own` usando `user_id = (SELECT auth.uid())`.
- `GRANT SELECT, INSERT, UPDATE, DELETE ON public.work_logs TO authenticated;`.

### Tipos en `packages/forge-core/src/types.ts`

```ts
export const WORK_LOG_KINDS = ["meeting", "review", "support", "milestone", "other"] as const;
export type WorkLogKind = (typeof WORK_LOG_KINDS)[number];

export interface WorkLog {
  id: string;
  projectId: string | null;
  summary: string;
  kind: WorkLogKind;
  durationMinutes: number | null;
  participants: string[];
  notes: string | null;
  occurredAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkLogCreateInput {
  summary: string;
  kind?: WorkLogKind; // default "other"
  projectId?: string | null;
  durationMinutes?: number | null;
  participants?: string[]; // default []
  notes?: string | null;
  occurredAt?: string; // ISO string, default now()
}

export interface WorkLogUpdateInput {
  summary?: string;
  kind?: WorkLogKind;
  projectId?: string | null;
  durationMinutes?: number | null;
  participants?: string[];
  addParticipants?: string[];
  removeParticipants?: string[];
  notes?: string | null;
  occurredAt?: string;
}

export interface WorkLogListOptions extends ListOptions {
  from?: string;
  to?: string;
  kind?: WorkLogKind;
  projectId?: string;
  participant?: string;
  q?: string; // ilike en summary y notes
}
```

### Extensión de tipos en Reporte y Analytics

- **Reporte (`packages/forge-core/src/report-helpers.ts` / CLI / MCP):** `forge_activity_report` y `forge-cli ticket report --json` mantienen `{ window, summary, tickets }` y agregan:
  - `workLogs`: array de `WorkLog` (enriquecido con `project: { id, name } | null`), ordenado por `occurredAt DESC`.
  - En `summary`: `workLogCount` y `workLogMinutes` (suma de `durationMinutes` no nulos en la ventana).
- **Analytics (`apps/web/src/features/dev-board/types/analytics.ts`):**
  - `AnalyticsData` agrega `workLogs: WorkLogEntry[]` (`id`, `kind`, `durationMinutes`, `occurredAt`, `summary`).
  - `AnalyticsSummary` agrega `workLogMs: number`, `workLogByKind: { kind: WorkLogKind; durationMs: number; count: number }[]` y desglose diario `workLogMs` en `loggedTime` (manteniendo intactos `loggedMs` de tickets, `averageCycleMs` y `throughput`).

### Reglas de validación

- `summary`: trim obligatorio, entre 2 y 240 caracteres.
- `durationMinutes`: entero positivo `1..1440` o `null`. En CLI se acepta formato legible (`15m`, `1h`, `1h30m`, o número entero de minutos).
- `participants`: se normalizan con `normalizeTags` (trim, minúsculas, sin vacíos ni duplicados). En `update`, `participants` reemplaza el array y no se combina con `addParticipants` / `removeParticipants` (mismo criterio que `SPEC 31`).
- `occurredAt`: rechaza fechas futuras (`> now + 1 minuto`, mismo criterio que `SPEC 32`).
- `update` exige al menos un campo. Borrar un proyecto deja sus `work_logs` con `project_id = NULL`.

## Plan de implementación

### Grupo 1 — Migración Supabase y `packages/forge-core`

- [x] 1.1 Crear `supabase/migrations/<timestamp>_work-logs.sql` con la tabla `public.work_logs`, constraints, índices `(user_id, occurred_at DESC)` y `(user_id, project_id, occurred_at DESC)`, triggers (`system.update_updated_at()`, `public.prevent_user_id_change()`), políticas RLS `work_logs_*_own` y `GRANT` a `authenticated`.
- [x] 1.2 Añadir `WORK_LOG_KINDS`, `WorkLogKind`, `WorkLog`, `WorkLogCreateInput`, `WorkLogUpdateInput` y `WorkLogListOptions` en `packages/forge-core/src/types.ts`, y crear `packages/forge-core/src/work-log-schema.ts` (reutilizando `normalizeTags` de `schema-utils.ts`).
- [x] 1.3 Implementar `createWorkLogsService` (`list`, `get`, `create`, `update`, `delete`) en `packages/forge-core/src/work-logs-service.ts` y exportarlo desde `packages/forge-core/src/index.ts`.
- [x] 1.4 Extender `packages/forge-core/src/activity-service.ts` (`listWorkLogsInRange`) y `packages/forge-core/src/report-helpers.ts` para incluir `workLogs` enriquecidos con proyecto y totales en el reporte, más tests unitarios en `packages/forge-core/tests/`.

### Grupo 2 — CLI (`apps/cli`)

- [x] 2.1 Añadir soporte de flags de Work Log y parsing de duración en minutos (`15m`, `1h`, `1h30m`, entero) en `apps/cli/src/flags.ts` y formateadores en `apps/cli/src/format.ts`.
- [x] 2.2 Implementar `apps/cli/src/commands/log.ts` (`list`, `get`, `add`, `update`, `delete`) y registrarlo en `apps/cli/src/main.ts`.
- [x] 2.3 Extender `forge-cli ticket report` (`apps/cli/src/commands/ticket.ts` y `apps/cli/src/report-format.ts`) para mostrar e incluir `workLogs` en salida de texto y `--json`, con tests en `apps/cli/tests/`.

### Grupo 3 — MCP (`apps/mcp`) y skills

- [x] 3.1 Exponer `workLogs` en `apps/mcp/src/services.ts` y definir los schemas de entrada en `apps/mcp/src/tool-schemas.ts`.
- [x] 3.2 Registrar `forge_list_work_logs`, `forge_create_work_log`, `forge_update_work_log`, `forge_delete_work_log` y extender `forge_activity_report` en `apps/mcp/src/tools.ts` y `apps/mcp/src/index.ts`, con tests en `apps/mcp/tests/`.
- [x] 3.3 Actualizar `apps/mcp/README.md` y `skills/forge/forge-weekly/SKILL.md` para reflejar el nuevo payload combinado (`tickets` + `workLogs`) y las tools de Work Log.

### Grupo 4 — Web: servicio, Server Actions y captura rápida global

- [x] 4.1 Crear `apps/web/src/features/work-log/schemas/work-log.ts`, `services/work-log-service.ts` (lecturas server-only y carga de datos de la semana) y `actions.ts` (Server Actions `createWorkLogAction`, `updateWorkLogAction`, `deleteWorkLogAction` con validación Zod, sesión y `revalidatePath`).
- [x] 4.2 Implementar `QuickLogDialog` (presets `15m`, `30m`, `1h`, `kind`, proyecto opcional, `participants`, `notes` y fecha sin futuro) e integrarlo en el shell autenticado: botón en la barra superior, atajo global `Cmd+Shift+L`, acción *"Log work"* en `command-palette.tsx` y entrada en `keyboard-shortcuts.tsx`.
- [x] 4.3 Añadir tests unitarios para `work-log/actions.ts` y `QuickLogDialog`.

### Grupo 5 — Web: superficie `/work-log` (Entries + Weekly Summary)

- [x] 5.1 Registrar `Work Log` (`/work-log`) en `apps/web/src/lib/tools.ts` y crear la ruta delgada `apps/web/src/app/(authenticated)/work-log/{page,loading,error}.tsx` leyendo semana (`week` Lunes–Domingo por defecto), `tab`, `kind`, `projectId` y `participant` desde `searchParams`.
- [x] 5.2 Implementar la pestaña **Entries** con navegación semana anterior/siguiente, barra de filtros, lista de entradas con edición en diálogo, borrado con confirmación y estado vacío.
- [x] 5.3 Implementar la pestaña **Weekly Summary** (tickets + `work_logs` agrupados por proyecto y tipo) y el generador de **Copy Markdown** (con duraciones incluidas), más tests unitarios del formateador Markdown y componentes principales.

### Grupo 6 — Web: integración en Analytics por proyecto

- [x] 6.1 Extender `apps/web/src/features/dev-board/types/analytics.ts` y `services/dev-board-analytics-service.ts` para cargar los `work_logs` del proyecto en el rango seleccionado.
- [x] 6.2 Actualizar el cálculo de resumen de Analytics y los componentes (`analytics-sections.tsx`, `analytics-charts.tsx`) para mostrar el desglose **Dev (tickets) vs. Work Log** (KPI de tiempo de Work Log, serie diaria apilada/comparada y desglose por `kind`), sin modificar *cycle time* ni *throughput*.
- [x] 6.3 Añadir tests unitarios para la carga y agregación de `work_logs` en Analytics.

## Criterios de aceptación

**Testing seams:**
- `packages/forge-core`: `createWorkLogsService` + `workLogCreateSchema`/`workLogUpdateSchema` + `activity-service` / `report-helpers` — cubre validaciones, normalización de `participants`, filtros y combinación tickets + `workLogs`; deja fuera SQL/RLS real de Postgres.
- `apps/web`: `work-log/actions.ts`, generador de Markdown semanal, `QuickLogDialog` y agregación de `dev-board-analytics-service.ts` — cubre mutaciones autenticadas, validación, formato copiado y desglose de tiempos; deja fuera pruebas E2E en navegador.
- `apps/cli` y `apps/mcp`: comandos `forge-cli log` / `forge-cli ticket report` y handlers en `apps/mcp/src/tools.ts` + `tool-schemas.ts` con servicios mockeados — cubre parsing de flags, payloads y contratos MCP.

- [ ] Crear un `work_log` desde Web (`QuickLogDialog`), CLI (`forge-cli log add`) y MCP (`forge_create_work_log`) persiste la fila en `public.work_logs` con `user_id = auth.uid()` y aparece en `/work-log`.
- [x] `participants` se normaliza (trim, minúsculas, sin vacíos ni duplicados) en Web, CLI y MCP; en `update`, enviar `participants` junto con `addParticipants` o `removeParticipants` falla con error de validación.
- [x] WHEN se envía `occurredAt` en el futuro (`> now + 1 minuto`) o `durationMinutes` fuera de `1..1440` THEN el schema rechaza la escritura con un mensaje claro sin insertar ni modificar filas.
- [x] Pulsar `Cmd+Shift+L`, elegir *"Log work"* en `CommandPalette` o usar el botón de la barra superior abre `QuickLogDialog` desde cualquier ruta autenticada; al guardar se cierra con toast de confirmación y revalida `/work-log`.
- [x] `/work-log` abre por defecto en la semana actual (Lunes–Domingo), permite navegar a semanas anteriores/siguientes y filtrar entradas por `kind`, `projectId` y `participant` reflejados en la URL (`searchParams`).
- [x] En `/work-log`, editar o eliminar una entrada (con confirmación) actualiza la lista y los totales de la semana sin recargar manualmente.
- [x] En la pestaña **Weekly Summary** de `/work-log`, el botón **Copy Markdown** copia un resumen agrupado por proyecto y tipo que incluye tickets y `work_logs` de la semana con sus duraciones cuando existan.
- [x] WHEN una semana no tiene tickets activos ni `work_logs` THEN `/work-log` (Entries y Weekly Summary) muestra un estado vacío limpio sin errores en consola.
- [x] `forge_activity_report` (MCP) y `forge-cli ticket report --json` devuelven `{ window, summary, tickets, workLogs }` respetando `days` / `since` / `until` y `projectId` opcional.
- [x] En `/dev-board/[projectId]/analytics`, los `work_logs` con ese `project_id` y `duration_minutes > 0` dentro del rango aparecen en el desglose **Dev vs. Work Log** (y por `kind`), mientras que los `work_logs` con `project_id = null` o sin duración no distorsionan los totales del proyecto ni cambian *cycle time* / *throughput*.
- [ ] Borrar un proyecto en Dev Board mantiene sus `work_logs` existentes con `project_id = null` (no los elimina en cascada).
- [x] `pnpm build`, `pnpm test` y `pnpm --filter @forge/mcp typecheck` pasan en verde.

## Decisiones

- **Sí:** incluir la integración de `work_logs` en Analytics por proyecto dentro de esta misma spec. Cierra completa la Fase 2 del plan diario sin dejar el desglose de tiempo pendiente para otra iteración.
- **No:** analítica global cross-project para logs sin proyecto. Hoy Analytics vive bajo `/dev-board/[projectId]/analytics`; una vista global requiere su propio diseño y queda para otra spec si hace falta.
- **Sí:** nueva superficie `/work-log` en el sidebar con pestañas **Entries** y **Weekly Summary**, más diálogo global de captura rápida (`Cmd+Shift+L`, botón en barra superior y acción en `CommandPalette`). Separa la actividad transversal (incluidos logs sin proyecto) del Kanban de Dev Board y mantiene el atajo `Cmd+K` intacto para `CommandPalette`.
- **No:** colgar Work Log dentro de `/dev-board` ni mantener el resumen solo en CLI/MCP. Obligaría a entrar a Dev Board para gestionar reuniones generales y dejaría el viernes sin lectura rápida en web.
- **Sí:** ventana por defecto **Lunes–Domingo** en `/work-log` con navegación semanal. Evita arrastrar el viernes anterior cuando se revisa el reporte del viernes a las 17:00.
- **Sí:** `participants` como `TEXT[]` normalizado (mismo patrón que `tags` en `SPEC 31`) con CRUD completo (`list`, `get`, `create`, `update`, `delete`). Permite filtrar por participante exacto desde el día 1 y corregir entradas sin borrarlas.
- **No:** `participants` como texto libre plano. Dificultaría filtrar por persona (`--participant`) y generaría duplicados por mayúsculas o espacios.
- **Sí:** extender `forge_activity_report` y `forge-cli ticket report` para devolver `workLogs` en el mismo payload. Mantiene el reporte semanal del viernes en una sola llamada de CLI o MCP.
- **Sí:** incluir duraciones en el botón **Copy Markdown** de la vista web (`/work-log`), manteniendo en `skills/forge/forge-weekly/SKILL.md` las reglas narrativas del skill para lectura en voz alta.
- **No:** Supabase Realtime sobre `work_logs`, grabación/transcripción de audio, chat IA en web ni calendario formal. Protege la simplicidad *browser-only* y *MCP-first* de Forge.

## Riesgos identificados

| Riesgo | Mitigación |
| ------ | ---------- |
| Límites de semana (Lunes–Domingo) desplazados por zona horaria entre servidor y navegador | Calcular el rango semanal en la zona horaria del cliente o normalizar con `YYYY-MM-DD` en `searchParams` (`week=YYYY-MM-DD` del lunes) y consultar el rango completo de esos 7 días de forma consistente. |
| Colisión del atajo `Cmd+Shift+L` con extensiones del navegador o cuando el foco está en un `<input>`/`<textarea>` | Ignorar el atajo cuando el foco está en campos editables (o usar el mismo guard de `CommandPalette`) y ofrecer siempre botón visible en la barra superior y entrada en `CommandPalette`. |
| Ruptura de consumidores actuales de `forge_activity_report` / `forge-cli ticket report --json` | Extender el objeto de respuesta de forma estrictamente aditiva (`workLogs` y contadores nuevos en `summary`) sin renombrar ni alterar los campos existentes (`window`, `tickets`). |

## Qué **no** entra en esta spec

- Grabación o transcripción de audio/video dentro de Forge.
- Chat o resúmenes con IA integrados en la interfaz web (se mantiene el flujo *MCP-first*).
- Calendario formal o integraciones con Google Calendar, Zoom o Slack.
- Analítica global cross-project para entradas sin proyecto (`project_id = null`).
- Vínculo directo entre un `work_log` y un ticket individual.
- Supabase Realtime para `work_logs` ni exportación a CSV/PDF.
- Vista diaria "Hoy" (`/today`, corresponde a Fase 4).

Cada uno de esos puntos, si llega a entrar, irá en su propia spec.
