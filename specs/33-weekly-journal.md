# SPEC 33 — Bitácora semanal (Weekly Journal)

> **Estado:** Implemented
> **Depende de:** SPEC 04 — Proyectos del Dev Board · SPEC 18 — Servidor MCP remoto · SPEC 26 — Reuniones · SPEC 27 — Detalle y acciones de reuniones · SPEC 31 — Notes
> **Fecha:** 2026-11-10
> **Objetivo:** Añadir una bitácora de entradas diarias con tipo, mostrada en una lista semanal lun–dom junto a tickets y reuniones, que Claude puede leer por MCP para resumir la semana.

## Alcance

**Incluye:**

- Tabla `public.journal_entries` con RLS por usuario, migración en `migrations/`.
- Entrada = día (`entry_date`), texto, tipo (`meeting`, `task`, `other`) y proyecto opcional. El día es editable, para anotar hoy lo del martes.
- Servicio `createJournalService` en `packages/forge-core`: CRUD de entradas y `weekLog(weekStart)`, que devuelve por día tickets con actividad, reuniones y entradas.
- Tool web `/journal` en `apps/web/src/features/journal/`: lista semanal lun–dom, navegación anterior/siguiente/hoy con `?week=YYYY-MM-DD`, alta rápida por día, edición y borrado. Entrada en `apps/web/src/lib/tools.ts`.
- Las reuniones y los tickets aparecen en su día como filas de solo lectura, con enlace a su detalle. No se duplican ni se copian a la bitácora.
- Cuatro tools en el MCP remoto: `forge_create_journal_entry`, `forge_update_journal_entry`, `forge_delete_journal_entry` y `forge_week_log` (lectura de la semana completa).
- Comando `forge-cli journal` (`week`, `add`, `update`, `delete`).
- Actualizar la skill `forge-weekly` para usar `forge_week_log` y escribir el resumen desde ahí.
- Tests en core, web, CLI y MCP; filas nuevas en `apps/mcp/README.md`.

**Fuera de alcance (specs futuras):**

- Vista de calendario mensual o anual (no se copia `full-calendar` de Zentra).
- Botón " " en la web; el resumen lo escribe Claude Code, un agente o la skill.
- Eliminar o fusionar Meetings con la bitácora.
- Editar o crear reuniones y tickets desde la lista semanal.
- Tags, markdown largo, adjuntos, entradas recurrentes o horas.
- Búsqueda y filtros por texto o tipo.
- Exportar el reporte (PDF, Slack, correo).
- Cambiar `forge_activity_report` ni `ticket report`.

## Modelo de datos

Migración nueva: `migrations/<timestamp>_journal-entries.sql`.

```sql
CREATE TABLE public.journal_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  project_id UUID NULL REFERENCES public.dev_board_projects(id) ON DELETE SET NULL,
  entry_date DATE NOT NULL DEFAULT current_date,
  kind TEXT NOT NULL DEFAULT 'other' CHECK (kind IN ('meeting', 'task', 'other')),
  body TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

Igual que `notes`: índice `(user_id, entry_date DESC)`, índice `(user_id, project_id)`, triggers `journal_entries_updated_at` y `journal_entries_prevent_user_change`, RLS con cuatro políticas `journal_entries_*_own` y `GRANT` a `authenticated`.

Tipos en `packages/forge-core/src/types.ts`:

```ts
const JOURNAL_KINDS = ["meeting", "task", "other"] as const;
type JournalKind = (typeof JOURNAL_KINDS)[number];

type JournalEntry = {
  id: string;
  entryDate: string; // YYYY-MM-DD
  kind: JournalKind;
  body: string;
  projectId: string | null;
  createdAt: string;
  updatedAt: string;
};

type JournalEntryCreateInput = {
  entryDate?: string; // default: today in the log time zone
  kind: JournalKind; // default "other" in forms
  body: string;
  projectId?: string | null;
};

type JournalEntryUpdateInput = Partial<JournalEntryCreateInput>; // at least one field

type WeekLogInput = {
  weekStart: string; // YYYY-MM-DD, must be a Monday
  timeZone?: string; // IANA; default from FORGE_TIME_ZONE
  projectId?: string;
};

type WeekLogDay = {
  date: string; // YYYY-MM-DD
  entries: JournalEntry[];
  meetings: Array<{
    id: string;
    title: string;
    meetingAt: string;
    project: { id: string; name: string } | null;
  }>;
  tickets: ActivityTicket[]; // same shape as the activity report, filtered to that day
};

type WeekLog = {
  weekStart: string;
  weekEnd: string; // Sunday
  days: WeekLogDay[]; // always 7, Monday to Sunday
};
```

Reglas:

- `body`: mínimo 1, máximo 2000, con trim. `entryDate`: fecha válida; se permite pasado y futuro.
- `projectId` debe ser un UUID de un proyecto del usuario. `null` desvincula la entrada. Borrar un proyecto deja sus entradas con `projectId: null`.
- `weekLog` exige que `weekStart` sea lunes y devuelve siempre 7 días, aunque estén vacíos.
- Cada reunión cae en el día de `meeting_at`, y cada ticket con eventos o comentarios cae en el día de esa actividad, ambos convertidos a `timeZone`. Un ticket con actividad en dos días aparece en los dos. Los tickets en `backlog` no aparecen, igual que en el reporte actual.
- El día de calendario de `entry_date` no se convierte: es la fecha que escribe el usuario.
- La zona horaria por defecto vive en config (`FORGE_TIME_ZONE`, valor `America/Lima`), no como constante en el servicio.
- Las entradas de cada día se ordenan por `created_at` ascendente.

## Plan de implementación

### Grupo 1 — Migración y core

- [x] 1.1 Crear `migrations/<timestamp>_journal-entries.sql`: tabla `journal_entries`, índices, triggers, RLS y `GRANT`, calcado de `20261016125500_notes.sql`.
- [x] 1.2 Añadir en `packages/forge-core/src/types.ts` `JOURNAL_KINDS`, `JournalKind`, `JournalEntry`, `JournalEntryCreateInput`, `JournalEntryUpdateInput`, `WeekLogInput`, `WeekLogDay` y `WeekLog`.
- [x] 1.3 Crear `packages/forge-core/src/journal-schema.ts` con `journalEntryCreateSchema`, `journalEntryUpdateSchema` y `weekLogInputSchema` (rechaza un `weekStart` que no sea lunes y un `timeZone` IANA inválido). Parsers como en `note-schema.ts`.
- [x] 1.4 Crear `packages/forge-core/src/journal-service.ts` con `createJournalService`: `get`, `create`, `update`, `delete` y `weekLog`. `weekLog` reúne entradas, reuniones (`meetings.meeting_at`) y tickets (reusando `createActivityService`), los reparte en 7 días según `timeZone` y los devuelve en orden. Exportar en `index.ts`.
- [x] 1.5 Tests en `packages/forge-core/tests/`: schema (lunes, tipo, longitud de `body`, `projectId`), `weekLog` siempre con 7 días, ticket con actividad en dos días, reunión en el borde de medianoche según la zona horaria, `backlog` excluido, filtro por proyecto.

### Grupo 2 — Web

- [x] 2.1 Crear `apps/web/src/features/journal/` (`components/`, `schemas/`, `services/`, `utils/`, `actions.ts`, `journal.tsx`) siguiendo `features/notes/`.
- [x] 2.2 Server Actions de crear, editar y borrar en `actions.ts`, con revalidación como en notes.
- [x] 2.3 Rutas `apps/web/src/app/(authenticated)/journal/` (`page.tsx`, `loading.tsx`, `error.tsx`). `?week=YYYY-MM-DD` parseado en `journal-week.ts` (cualquier fecha cae a su lunes; si falta o es inválida, la semana actual).
- [x] 2.4 Componentes: cabecera con rango de la semana y botones anterior/siguiente/hoy, una sección por día con sus filas (entradas editables; reuniones y tickets de solo lectura con enlace), alta rápida por día con selector de tipo y proyecto opcional, diálogos de edición y borrado. Filtro de proyecto en `searchParams`.
- [x] 2.5 Registrar la tool en `apps/web/src/lib/tools.ts` (categoría `Productivity`).
- [x] 2.6 Tests colocados: `journal-week.ts`, cabecera de la semana, formulario y días vacíos.

### Grupo 3 — MCP

- [x] 3.1 Añadir `journal: createJournalService({ client })` en `apps/mcp/src/services.ts`, `FORGE_TIME_ZONE` en `apps/mcp/src/env.ts` y `.dev.vars.example`, y extender `apps/mcp/tests/helpers/mock-services.ts`.
- [x] 3.2 Schemas en `apps/mcp/src/tool-schemas.ts`: `weekLogInput`, `journalEntryId`, create y update.
- [x] 3.3 Handlers en `apps/mcp/src/tools.ts` y registro en `apps/mcp/src/index.ts`: `forge_create_journal_entry`, `forge_update_journal_entry`, `forge_delete_journal_entry` y `forge_week_log`. Errores por `toToolError`.
- [x] 3.4 Tests en `apps/mcp/tests/` y las cuatro filas en `apps/mcp/README.md`.

### Grupo 4 — CLI

- [x] 4.1 Crear `apps/cli/src/commands/journal.ts` (`week`, `add`, `update`, `delete`) calcado de `note.ts`. Flags `--date`, `--kind`, `--project-id`, `--week`.
- [x] 4.2 Añadir `formatWeekLogText` y las variantes JSON en `apps/cli/src/format.ts`.
- [x] 4.3 Registrar `journal` en `apps/cli/src/main.ts` y en su ayuda.
- [x] 4.4 Tests en `apps/cli/tests/lib/format.test.ts`.

### Grupo 5 — Skill y docs

- [x] 5.1 Actualizar `skills/forge/forge-weekly/SKILL.md`: usar `forge_week_log` (o `forge-cli journal week --json`) con la semana lun–dom, incluir entradas y reuniones, y quitar la sección "Otros" dictada. Mantener las reglas de solo lectura y de no mostrar horas ni ids.
- [x] 5.2 Crear `skills/forge/forge-journal/SKILL.md`: cuándo anotar ("anota que me reuní con X"), qué tipo elegir, la regla de no inventar entradas y no pedir `project-id` si es global.
- [x] 5.3 Actualizar `docs/ROADMAP.md` (Tools activas), `docs/IDEAS.md` y el `README` del CLI si lista comandos.
- [x] 5.4 Correr `pnpm lint`, `pnpm test` y `pnpm build`.

## Criterios de aceptación

- [ ] La migración crea `public.journal_entries` con RLS. Un usuario no ve, edita ni borra entradas de otro.
- [ ] Borrar un proyecto deja sus entradas con `project_id` en `NULL` y no las elimina.
- [x] `body` vacío o de más de 2000 caracteres, `kind` fuera de `meeting|task|other` y `projectId` que no es UUID fallan en el schema y no llaman al servicio.
- [x] `weekLog` rechaza un `weekStart` que no sea lunes o un `timeZone` inválido, y siempre devuelve 7 días de lunes a domingo, aunque estén vacíos.
- [x] Una reunión y un ticket con actividad caen en el día correcto según `timeZone`, incluso cerca de medianoche. Un ticket con actividad en dos días aparece en ambos. Los tickets en `backlog` no aparecen.
- [ ] `/journal` aparece en el sidebar y en la command palette. Redirige a login sin sesión.
- [ ] `/journal` abre en la semana actual. Anterior, siguiente y Hoy cambian `?week=` y sobreviven a recargar. Una fecha cualquiera en `?week=` cae en su lunes, y un valor inválido muestra la semana actual.
- [ ] Desde `/journal` se puede crear, editar y borrar una entrada. La fecha se puede cambiar al crear y al editar.
- [ ] Las reuniones y los tickets se muestran en su día como filas de solo lectura con enlace a su detalle, y no se pueden editar desde la lista.
- [ ] El filtro de proyecto en `searchParams` limita entradas, reuniones y tickets de la semana a ese proyecto.
- [x] Las cuatro tools `forge_*` de la bitácora existen en el MCP. `forge_update_journal_entry` rechaza llamadas sin campos. `forge_delete_journal_entry` devuelve `{ id }`, y un id inexistente sale como `Journal entry not found.` por `toToolError`.
- [x] `forge_week_log` y `forge-cli journal week` devuelven la misma estructura que la web.
- [ ] `forge-cli journal week|add|update|delete` funciona y soporta salida JSON.
- [x] `skills/forge/forge-weekly/SKILL.md` usa `forge_week_log`. `skills/forge/forge-journal/SKILL.md` existe y describe cuándo anotar.
- [x] `forge_activity_report` y `ticket report` no cambian de contrato.
- [x] Tests nuevos en core, web, CLI y MCP. `pnpm lint`, `pnpm test` y `pnpm build` pasan.
- [x] `docs/ROADMAP.md` y `apps/mcp/README.md` reflejan la bitácora.

## Decisiones

- **Sí:** Tabla nueva `journal_entries` en vez de reusar Notes. Una nota pide título, tags y markdown; una entrada es una línea con día y tipo, y la captura rápida es el punto.
- **Sí:** Entrada = `entry_date` + `kind` (`meeting`, `task`, `other`) + `body` + proyecto opcional. El tipo lo pidió el usuario para agrupar el reporte. Sin tags.
- **Sí:** Lista semanal lun–dom con navegación por `?week=`. Es la vista del viernes y es más barata que un calendario.
- **Sí:** La bitácora lee tickets y reuniones en su día; no los copia. Cada dato tiene una sola fuente de verdad.
- **Sí:** Meetings se queda. Tiene asistentes, contexto y decisiones, y SPEC 26/27 ya están implementados. Fusionarlo es una migración de datos sin beneficio hoy; se evalúa en otra spec.
- **Sí:** Tool MCP nueva `forge_week_log`, no extender `forge_activity_report`. El reporte actual usa una ventana rodante y es un contrato publicado; la bitácora usa semana calendario.
- **Sí:** El resumen lo escribe Claude Code, un agente o la skill `forge-weekly`. La web no llama a ningún modelo ni guarda claves de IA.
- **Sí:** Web + MCP + CLI, por decisión del usuario. Cinco grupos commiteables.
- **Sí:** `FORGE_TIME_ZONE` en config con valor `America/Lima`. Tickets y reuniones se guardan en UTC y necesitan una zona para caer en su día. Un valor fijo basta para una herramienta de un solo usuario y sirve igual al MCP y al CLI.
- **No:** Copiar `full-calendar` de Zentra (632 líneas, depende de `react-hotkeys-hook`). Con lista semanal sobra; se reconsidera si llega una vista mensual.
- **No:** Botón "Resumir con IA" en la web. Evita claves, costo y una segunda ruta de resumen.
- **No:** Eliminar Meetings ni editar tickets y reuniones desde la lista semanal.
- **No:** Cambiar `forge_activity_report` ni `ticket report`.
- **No:** Zona horaria tomada del navegador. El MCP y el CLI no tienen navegador y la semana debe verse igual en los tres.

## Riesgos

- **La bitácora queda vacía.** Si anotar cuesta, el viernes solo habrá tickets. Mitigación: alta rápida por día en la web, `forge_create_journal_entry` para decírselo a Claude, y la skill `forge-journal`. Si tras unas semanas sigue vacía, es señal para descartar la tool.
- **Día incorrecto cerca de medianoche.** Reuniones y tickets se guardan en UTC y dependen de `FORGE_TIME_ZONE`. Una zona mal puesta mueve cosas de día. Mitigación: tests de borde de medianoche con `America/Lima`, y `timeZone` validado como IANA.
- **Tickets repetidos entre días.** Un ticket con actividad lunes y miércoles aparece en ambos. Es intencional, pero puede leerse como duplicado. Mitigación: la fila muestra solo la actividad de ese día, no el ticket completo.
- **Dos fuentes para reuniones.** El usuario puede anotar una reunión como entrada `meeting` y también en Meetings, y verla dos veces. Mitigación: la skill `forge-journal` indica usar Meetings cuando hay contexto y decisiones, y la entrada solo para menciones breves.
- **Consultas por semana.** `weekLog` junta tres fuentes en una llamada: entradas, reuniones y eventos de tickets. Con volumen personal pesa poco. Si crece, paginar los eventos, como ya hace `activity-service.ts` (`PAGE_SIZE = 100`).
- **Contrato del MCP.** `forge_week_log` devuelve una estructura anidada que la skill `forge-weekly` va a depender de leer. Mitigación: tipos compartidos en core y el mismo resultado en web, MCP y CLI (criterio de aceptación).
- **Alcance grande.** Cinco grupos en cuatro áreas. Mitigación: cada grupo deja el sistema funcional y se commitea aparte.
