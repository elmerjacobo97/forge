# Forge

> Workspace personal para desarrollo, en una sola pestaña.

## Qué es

Forge es un workspace personal de desarrollo que reúne el día a día, los proyectos, el trabajo fuera de tickets, los posts, los documentos y los enlaces. Web, CLI y MCP comparten datos de Supabase.

Hoy el objetivo no es ser un producto SaaS, sino la herramienta diaria del autor: rápida, privada y útil sin fricción.

## Principios

- **Simplicidad:** cada herramienta resuelve un problema concreto; si no se usa, se poda.
- **Server-first, cliente mínimo:** las vistas de datos se renderizan en el servidor; el estado de cliente queda en las islas interactivas (filtros en URL, arrastrar, diálogos).
- **Privacidad:** datos persistentes viven en el Supabase propio con RLS por usuario.
- **Browser-only:** sin Tauri, Rust ni IPC nativo. Si el navegador no puede, no entra.
- **Criterio antes que volumen:** pocas herramientas, bien hechas. Cada feature nueva debe ganarse su lugar.

## Qué incluye

### Superficies con datos

- **Today:** inicio del día con tickets en curso, Review Inbox, registro rápido y resumen de la semana.
- **Projects (Dev Board):** kanban por proyecto con columnas fijas, drag & drop, time tracking automático en "In Progress", analítica (cycle time, tiempo registrado, throughput), responsable de texto libre opcional y actualización en vivo vía Supabase realtime (los cambios del CLI se reflejan sin recargar).
- **Resources:** enlaces con categoría, tags y descripción. Web y CLI usan misma tabla `resources`.
- **Work Log:** trabajo fuera de tickets (reuniones, revisiones, soporte, hitos) y reporte semanal.
- **Posts:** calendario y tablero de contenido para TikTok.
- **Docs:** notas, specs, reuniones y decisiones en markdown, con tags y proyecto opcional. Un doc o un proyecto se puede compartir con un enlace público de solo lectura, con comentarios opcionales. Usa la tabla `notes`.

### CLI (`forge-cli`)

Opera proyectos, tickets, docs, posts, work logs y recursos. `bookmark` queda como alias de `resource`.

### MCP remoto

Da a los agentes las mismas áreas que el CLI. La lista de herramientas está en [`apps/mcp/README.md`](../apps/mcp/README.md).

## Arquitectura

- Next.js 16 con App Router. Las rutas (`src/app`) son delgadas y componen features; la lógica vive en `src/features/<feature>`.
- Lecturas: Server Components llaman a servicios server-only.
- Mutaciones: Server Actions con validación Zod y re-validación de sesión; `revalidatePath` donde la vista depende del servidor.
- Lecturas de cliente que lo requieren (board, analítica, comentarios de tickets y búsqueda) pasan por Route Handlers autenticados.
- Los filtros de listas viven en la URL (`searchParams`), no en estado de cliente.

## Fuera de alcance

- Apps nativas o de escritorio.
- Multi-tenant o equipos (el modelo es un usuario por cuenta).
- Sustituir el navegador por integraciones a nivel de sistema operativo.
