# Roadmap — Forge

> Complementa `docs/product.md` (alcance). Forge es browser-first: `apps/cli` ya existe sobre la misma API Supabase y no hay plan de app nativa.

## Estado actual

- **Stack:** Next.js 16 (App Router, Server Components, Server Actions) + React 19 + Supabase (Postgres con RLS). Tailwind 4 + shadcn/ui.
- **Sin TanStack Query:** el server-state se maneja con lecturas en servidor, Server Actions para mutaciones y Route Handlers para polling/paginación de cliente.
- **Tools activas (3):** Dev Board, Notes y Resources.
- **Limpieza actual:** se quitaron Ideas, Meetings, Flows (Project Map), Journal, Webhook Inspector y Uptime Monitor de web, CLI, MCP y Supabase.
- **Tests:** 888 tests con Vitest en core, web, CLI y MCP.

## Hecho en la última pasada

- Poda de Ideas, Meetings, Flows (Project Map), Journal, Webhook Inspector y Uptime Monitor en web, CLI, MCP y base de datos.
- Resources ahora comparte una tabla y un contrato entre web y CLI; `bookmark` sigue como alias.
- El responsable opcional de texto libre está disponible en Dev Board web, CLI y MCP.
- Filtros de listas en `searchParams` con islas de cliente mínimas.
- Un módulo por diálogo (`add`, `edit`, `delete`) en cada recurso.
- Route Handlers para: paginación de tickets y analítica del board.
- `loading.tsx` y `error.tsx` por grupo de rutas.
- Estados de página del dev board centralizados en `utils/board-state.ts` con tests.

## Pendientes y mejoras

### Alta prioridad

- **Dev Board:** undo de drag fallido con snapshot por columna (hoy revierte solo la columna afectada completa).

### Media

- **`use cache`:** aplicarlo solo si aparece data global cacheable (hoy todo lo server-side es por usuario).

### Baja

- **Accesibilidad:** corregir hallazgos de React Doctor en superficies activas.
- **Complejidad:** dividir `project-analytics.tsx` y `ticket-card.tsx` en subcomponentes con responsabilidades claras (React Doctor: control-flow complexity).
- **Duplicación JSX:** reducir duplicación de formularios y diálogos de borrado si React Doctor la detecta.
- **Formato:** revisar `pnpm format:check` después de la poda.
