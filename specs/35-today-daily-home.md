# SPEC 35 — Vista "Hoy" (Home diario)

> **Estado:** Implementado
> **Depende de:** SPEC 24 — Review Inbox · SPEC 32 — Registro manual e historial editable de tiempo en tickets · SPEC 33 — Work Log y Reporte Semanal  
> **Fecha:** 2026-12-18  
> **Objetivo:** Incorporar `/today` como pantalla de inicio autenticada de Forge con los tickets en foco (`in_progress` y `Review Inbox`), captura rápida inline de Work Log con entradas del día y resumen ejecutivo de la semana con copia directa del Reporte Semanal.

## Alcance

**Incluye:**

- **Navegación, redirecciones y protección de rutas (`apps/web`):**
  - Nueva ruta autenticada `/today` en `apps/web/src/app/(authenticated)/today/` (`page.tsx`, `loading.tsx`, `error.tsx`) con la herramienta `Today` en primer lugar de `apps/web/src/lib/tools.ts` (visible en el sidebar y en `CommandPalette`).
  - Actualizar `apps/web/src/proxy.ts` para redirigir `/` a `/today` cuando hay sesión activa (manteniendo `/login` si no hay sesión) e incluir `/today` y `/work-log` en `protectedPathPrefixes`.
  - Actualizar `safeRedirectPath()` en `apps/web/src/features/auth/oauth.ts` y el enlace de retorno en `apps/web/src/app/not-found.tsx` para apuntar a `/today` como destino por defecto.
- **Servicio de agregación (`apps/web/src/features/today/services/today-service.ts`):**
  - Carga en paralelo los tickets en `in_progress` (excluyendo proyectos con `status = 'archived'`, ordenados primero los activos sin pausar y luego por `last_moved_at` descendente), los ítems de `Review Inbox` reutilizando `listReviewInbox()` y los datos de la semana actual (Lunes–Domingo) reutilizando `workLogService.fetchWeeklyData()`.
  - Calcula los totales semanales (tickets con actividad, tickets en `done`, entradas de Work Log, tiempo de desarrollo y tiempo de Work Log) y separa las entradas de `work_logs` correspondientes al día actual (`YYYY-MM-DD`).
- **Vista `/today` con 3 bloques (`apps/web/src/features/today/`):**
  - **1. En foco ahora:** lista ejecutiva de lectura de tickets en `in_progress` (proyecto, estado corriendo/pausado, tiempo acumulado y enlace directo a `/dev-board/[projectId]` y a `prUrl` si existe) + tarjeta/sección de `Review Inbox` con conteo total, vista previa compacta de ítems en `validation`/`review` y enlace a `/dev-board/inbox`.
  - **2. Quick Log:** barra compacta de 1 línea con input de `summary`, selectores compactos de `kind` (default `meeting`), `project` (opcional) y presets de duración (`15m`, `30m`, `1h`), que guarda con Enter vía `createWorkLogAction` y refresca la vista; incluye acceso al diálogo completo (`QuickLogDialog`) y debajo muestra la lista de entradas registradas hoy.
  - **3. Esta semana:** resumen ejecutivo de la semana actual (tickets completados/activos, entradas de Work Log, tiempo total desglosado en desarrollo vs. Work Log), botón directo a `/work-log?tab=summary` y botón **Copy Markdown** reutilizando `buildWeeklyMarkdown()`.
  - Estados vacíos compactos y claros en cada bloque cuando no hay datos.
- **Revalidación cruzada:**
  - Agregar `revalidatePath("/today")` en `apps/web/src/features/work-log/actions.ts` y `apps/web/src/features/dev-board/actions.ts` para que las mutaciones mantengan `/today` sincronizado.
- **Tests (`apps/web`):**
  - Pruebas unitarias en `today-service.test.ts` (Supabase mockeado), pruebas de UI/interacción para el Quick Log inline y renderizado de bloques (`today-view.test.tsx`), y actualización de tests de redirección (`oauth.test.ts`, `actions.test.ts`).

**Fuera de alcance (para specs futuras):**

- Mutaciones de tickets desde `/today` (pausar/reanudar timer, mover columnas, editar o crear tickets); se hacen en `/dev-board/[projectId]` o `/dev-board/inbox`.
- Nuevas tablas, columnas o migraciones en Supabase.
- Comandos nuevos en `apps/cli` o tools nuevas en `apps/mcp` (esta fase es exclusivamente web).
- Edición o borrado inline de entradas de Work Log desde la lista de hoy (se editan/borran en `/work-log`).
- Selector de fechas históricas en `/today` (siempre muestra el día actual y la semana en curso; el histórico vive en `/work-log`).
- Bloques de `Docs & Specs` o `Resources` recientes dentro de `/today`.
- Actualizaciones en tiempo real vía Supabase Realtime (se usa revalidación por Server Actions y navegación).

## Arquitectura y flujo

```mermaid
flowchart LR
  Entry["/ & OAuth callback (proxy.ts / oauth.ts)"] -->|sesión activa| Page["(authenticated)/today/page.tsx"]
  Page --> Svc["today-service.ts: fetchTodayData()"]
  Svc --> DB["Supabase: dev_board_tickets + dev_board_projects"]
  Svc --> Inbox["review-inbox-service.ts: listReviewInbox()"]
  Svc --> WL["work-log-service.ts: fetchWeeklyData()"]
  Page --> View["TodayView (En foco · Quick Log · Esta semana)"]
  View -->|Enter / guardar| Act["work-log/actions.ts: createWorkLogAction()"]
  View -->|Copy Markdown| MD["weekly-markdown.ts: buildWeeklyMarkdown()"]
  Act -->|revalidatePath /today| Page
```

Resumen del flujo:

1. **Entrada y enrutamiento:** `proxy.ts` y `safeRedirectPath()` redirigen la raíz autenticada y el post-login a `/today`, manteniendo `/today` y `/work-log` protegidos frente a sesiones no autenticadas.
2. **Carga server-side en paralelo:** `(authenticated)/today/page.tsx` llama a `todayService.fetchTodayData()`, que consulta en paralelo tickets en `in_progress` (excluyendo proyectos archivados), `listReviewInbox()` y `workLogService.fetchWeeklyData()` para la semana actual (Lunes–Domingo).
3. **Interacción y sincronización:** `TodayView` renderiza los 3 bloques; el Quick Log inline reutiliza `createWorkLogAction()` (que revalida `/today`, `/work-log` y `/dev-board`) y el botón de copia semanal reutiliza `buildWeeklyMarkdown()` sin duplicar lógica de formato.

## Modelo de datos

Esta feature **no introduce nuevas tablas, columnas ni migraciones en Supabase**. Reutiliza el esquema existente de `dev_board_projects`, `dev_board_tickets`, `dev_board_events`, `dev_board_ticket_comments`, `dev_board_time_entries` y `work_logs` (SPEC 04, SPEC 24, SPEC 32 y SPEC 33).

Se definen únicamente tipos de solo lectura en `apps/web/src/features/today/types.ts` para el payload agregado de `/today`:

```ts
import type { ReviewInboxItem } from "@/features/dev-board/types/review-inbox";
import type {
  WeeklyTicketActivity,
  WorkLog,
  WorkLogProjectOption,
} from "@/features/work-log/types";

export interface TodayFocusTicket {
  id: string;
  projectId: string;
  projectName: string;
  title: string;
  priority: "low" | "med" | "high";
  isPaused: boolean;
  timerStartedAt: string | null;
  totalElapsedMs: number;
  lastMovedAt: string;
  prUrl: string | null;
}

export interface TodayWeeklySummary {
  weekStart: string;
  weekEnd: string;
  weekLabel: string;
  activeTicketCount: number;
  completedTicketCount: number;
  workLogCount: number;
  devElapsedMs: number;
  workLogMinutes: number;
  tickets: WeeklyTicketActivity[];
  workLogs: WorkLog[];
}

export interface TodayData {
  todayDate: string; // YYYY-MM-DD (fecha local del servidor al renderizar)
  inProgressTickets: TodayFocusTicket[];
  reviewInbox: ReviewInboxItem[];
  todayWorkLogs: WorkLog[];
  projects: WorkLogProjectOption[];
  weekly: TodayWeeklySummary;
}
```

Convenciones:

- `inProgressTickets` excluye proyectos con `status = 'archived'` y ordena primero `isPaused === false` (timer corriendo) y luego `lastMovedAt` descendente.
- `todayWorkLogs` se filtra desde `weekly.workLogs` tomando las entradas cuya fecha (`occurredAt.slice(0, 10)`) coincide con `todayDate`, manteniendo orden descendente por `occurredAt`.
- `weekly.devElapsedMs` usa la misma regla que `buildWeeklyMarkdown()` (`weekElapsedMs > 0 ? weekElapsedMs : totalElapsedMs`).

## Plan de implementación

### Grupo 1 — Servicio de datos y tipos de `Today`

- [x] 1.1 Crear `apps/web/src/features/today/types.ts` con las interfaces `TodayFocusTicket`, `TodayWeeklySummary` y `TodayData`.
- [x] 1.2 Crear `apps/web/src/features/today/services/today-service.ts` con `todayService.fetchTodayData(now?)`, consultando en paralelo tickets `in_progress` (excluyendo proyectos con `status = 'archived'` y ordenando activos antes que pausados y por `last_moved_at` descendente), `listReviewInbox()` y `workLogService.fetchWeeklyData()` para la semana en curso, derivando `todayWorkLogs` y los totales semanales.
- [x] 1.3 Crear `apps/web/src/features/today/services/today-service.test.ts` (Supabase mockeado) cubriendo exclusión de proyectos archivados, orden de tickets `in_progress`, filtrado de entradas de hoy, cálculo de totales semanales y estados vacíos.

### Grupo 2 — Componentes de UI y ruta `/today`

- [x] 2.1 Crear `apps/web/src/features/today/components/today-focus-section.tsx` con el bloque **En foco ahora**: lista de tickets `in_progress` (proyecto, indicador corriendo/pausado, tiempo acumulado, enlace a `/dev-board/[projectId]` y a `prUrl` si existe) + resumen de `Review Inbox` (conteo total, vista previa compacta de ítems en `validation`/`review` y enlace a `/dev-board/inbox`), con estados vacíos.
- [x] 2.2 Crear `apps/web/src/features/today/components/today-quick-log.tsx` con la barra inline de 1 línea (`summary`, `kind` con default `meeting`, `project` opcional y presets `15m`/`30m`/`1h`, envío con Enter vía `createWorkLogAction`, toast y `router.refresh()`), botón para abrir `QuickLogDialog` completo y lista de entradas registradas hoy.
- [x] 2.3 Crear `apps/web/src/features/today/components/today-weekly-section.tsx` con el bloque **Esta semana**: contadores ejecutivos (tickets completados/activos, entradas de Work Log, tiempo de desarrollo vs. Work Log), botón **Copy Markdown** reutilizando `buildWeeklyMarkdown()` y enlace a `/work-log?tab=summary`.
- [x] 2.4 Crear `apps/web/src/features/today/today-view.tsx` ensamblando los 3 bloques, crear la ruta `apps/web/src/app/(authenticated)/today/` (`page.tsx`, `loading.tsx`, `error.tsx`), y agregar `apps/web/src/features/today/today-view.test.tsx` (`// @vitest-environment jsdom`) cubriendo renderizado, envío del Quick Log inline, Copy Markdown y estados vacíos.

### Grupo 3 — Navegación, redirecciones por defecto y revalidación cruzada

- [x] 3.1 Agregar `Today` en primer lugar de `apps/web/src/lib/tools.ts` para mostrarlo primero en el sidebar y en `CommandPalette`.
- [x] 3.2 Actualizar `apps/web/src/proxy.ts` para redirigir `/` → `/today` cuando hay sesión activa e incluir `/today` y `/work-log` en `protectedPathPrefixes`; actualizar el destino por defecto en `apps/web/src/features/auth/oauth.ts` (`safeRedirectPath`) y en `apps/web/src/app/not-found.tsx` hacia `/today`.
- [x] 3.3 Agregar `revalidatePath("/today")` en `apps/web/src/features/work-log/actions.ts` y `apps/web/src/features/dev-board/actions.ts`, y actualizar los tests existentes afectados (`oauth.test.ts`, `auth/actions.test.ts`, `work-log/actions.test.ts`, `dev-board/actions.test.ts`).

## Criterios de aceptación

**Testing seams:**

- `todayService.fetchTodayData()` — verifica consultas en paralelo, exclusión de proyectos archivados, ordenamiento de tickets `in_progress`, filtrado de entradas de hoy y agregación de totales semanales; deja fuera el renderizado visual.
- `TodayView` / `TodayQuickLog` (`jsdom` en Vitest) — verifica renderizado de los 3 bloques, estados vacíos, envío del Quick Log inline vía `createWorkLogAction`, manejo de error al guardar y copia del Markdown semanal; deja fuera estilos CSS y navegación real del navegador.
- `safeRedirectPath()` y Server Actions (`work-log/actions.ts`, `dev-board/actions.ts`) — verifica redirección por defecto a `/today` y llamadas a `revalidatePath("/today")`.

- [x] Al visitar `/` con sesión activa, Forge redirige automáticamente a `/today`; sin sesión activa, redirige a `/login`.
- [x] Al visitar `/today` o `/work-log` sin sesión activa, `proxy.ts` redirige a `/login?redirect=<ruta>`.
- [x] Tras completar login sin parámetro `redirect` válido, `safeRedirectPath()` redirige a `/today`.
- [x] `Today` aparece como primera herramienta en el sidebar y es navegable desde `CommandPalette`.
- [x] El bloque **En foco ahora** muestra los tickets en `in_progress` de proyectos no archivados (activos antes que pausados, luego por `last_moved_at` descendente) con enlace directo a `/dev-board/[projectId]` y a `prUrl` cuando existe.
- [x] El bloque **En foco ahora** muestra el conteo y vista previa de `Review Inbox` (`validation` y `review`, sin proyectos archivados) con enlace directo a `/dev-board/inbox`.
- [x] CUANDO no hay tickets en `in_progress` o `Review Inbox` está vacío, ENTONCES cada sub-sección muestra un estado vacío claro con enlace a `/dev-board` sin romper el layout.
- [x] Desde la barra inline de **Quick Log**, escribir un `summary`, elegir `kind` (default `meeting`), `project` opcional y un preset (`15m`/`30m`/`1h`) y presionar Enter guarda vía `createWorkLogAction`, limpia el input y muestra la nueva entrada en la lista de hoy y en los contadores semanales.
- [x] CUANDO `createWorkLogAction` devuelve error (ej. `summary` inválido o fallo de red/auth), ENTONCES la barra inline muestra el mensaje de error y conserva el texto escrito para reintentar.
- [x] El botón de detalle en **Quick Log** abre `QuickLogDialog` completo para capturar notas o participantes sin salir de `/today`.
- [x] El bloque **Esta semana** muestra los contadores de tickets activos/completados, entradas de Work Log y tiempo desglosado (desarrollo vs. Work Log) de la semana actual (Lunes–Domingo), con enlace a `/work-log?tab=summary`.
- [x] Hacer clic en **Copy Markdown** en el bloque **Esta semana** copia al portapapeles la salida de `buildWeeklyMarkdown()` y muestra confirmación visual; si la semana está vacía, copia el mensaje vacío sin lanzar errores.
- [x] Mutaciones en `work-log/actions.ts` y `dev-board/actions.ts` llaman a `revalidatePath("/today")`.
- [x] `pnpm test` y `pnpm build` pasan sin errores tras los cambios.

## Decisiones

- **Sí:** Usar `/today` como ruta dedicada y cambiar la redirección de `/` y del fallback post-login (`safeRedirectPath`) hacia `/today`. Mantiene una URL explícita, se integra de forma natural en `tools.ts`/sidebar/`CommandPalette` y cumple el objetivo de abrir Forge directo en el resumen diario.
- **No:** Renderizar "Hoy" directamente en `/` sin redirección. Complicaría `proxy.ts` y `getToolByPath("/")` sin aportar ventaja funcional real.
- **No:** Mantener `/` → `/dev-board` dejando `/today` como ruta opcional. Debilitaría el propósito principal de la Fase 4 (ver el foco del día en 3 segundos al abrir Forge).
- **Sí:** Mantener el bloque **En foco ahora** como lectura ejecutiva con enlaces directos al tablero del proyecto (`/dev-board/[projectId]`), al PR y a `/dev-board/inbox`. Evita duplicar la lógica de transiciones y timers del Kanban.
- **No:** Agregar botones inline de pausar/reanudar timer o mover columnas dentro de `/today`. Aumenta complejidad y riesgo de desincronización frente al tablero.
- **Sí:** Incluir barra inline de 1 línea en **Quick Log** + lista de entradas de hoy + botón al `QuickLogDialog` completo, reutilizando `createWorkLogAction`. Da confirmación visual inmediata de lo registrado hoy sin duplicar validaciones ni lógica de servidor.
- **No:** Ocultar la lista de entradas de hoy y mostrar solo un toast. Obligaría a ir a `/work-log` para verificar qué ya se anotó durante el día.
- **Sí:** Incluir botón **Copy Markdown** directo en el bloque **Esta semana** reutilizando `buildWeeklyMarkdown()`, además del enlace a `/work-log?tab=summary`. Permite cerrar el reporte del viernes a las 17:00 en un clic desde `/today`.
- **Sí:** Mantener la Fase 4 exclusivamente en `apps/web` sin nuevas migraciones ni cambios en CLI/MCP, y agregar `/work-log` junto con `/today` a `protectedPathPrefixes` en `proxy.ts`.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Diferencia de zona horaria entre servidor (UTC) y navegador al filtrar `todayWorkLogs` cerca de medianoche | Mantener la misma convención de fecha que `parseWeekStart()` en `apps/web/src/features/work-log/utils/week.ts` y mantener el acceso directo a `/work-log` con toda la semana visible. |
| Tests existentes acoplados a `/dev-board` como destino por defecto o a un número fijo de llamadas a `revalidatePath` | Actualizar explícitamente `oauth.test.ts`, `auth/actions.test.ts`, `work-log/actions.test.ts` y `dev-board/actions.test.ts` en el Grupo 3 y validar con `pnpm test`. |

## Lo que **no** entra en esta spec

- Mutaciones de tickets desde `/today` (pausar/reanudar timer, mover columnas, editar o crear tickets).
- Nuevas tablas, columnas o migraciones en Supabase.
- Comandos nuevos en `apps/cli` o tools nuevas en `apps/mcp`.
- Edición o borrado inline de entradas de Work Log dentro de `/today`.
- Selector de días históricos en `/today`.
- Bloques de `Docs & Specs` o `Resources` recientes en `/today`.
- Actualizaciones en tiempo real vía Supabase Realtime.

Cada uno de estos puntos, si llega a necesitarse, irá en su propia spec.
