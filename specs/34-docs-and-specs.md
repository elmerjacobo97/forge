# SPEC 34 — Docs & Specs: workspace de documentos y revisión compartida

> **Estado:** Implementada
> **Depende de:** SPEC 04 — Proyectos del Dev Board · SPEC 18 — Servidor MCP remoto · SPEC 31 — Notes
> **Fecha:** 2026-12-17
> **Objetivo:** Evolucionar Notes hacia un workspace de Docs & Specs con tipos, estados de revisión, vista completa con TOC integrada en proyectos, enlaces compartibles de solo lectura con comentarios de clientes en `/s/[token]` y paridad en CLI y MCP.

## Alcance

**Incluye:**

- **Base de datos (`supabase/migrations/`):**
  - Extender `public.notes` con `kind` (`note | spec | meeting | decision`, default `'note'`), `status` (`draft | in_review | approved`, nullable), `share_token` (único, nullable) y `shared_at` (nullable), manteniendo todos los registros existentes sin pérdida de datos.
  - Nueva tabla `public.note_comments` (`id`, `note_id`, `user_id`, `author_name`, `body`, `resolved_at`, `created_at`) con RLS del dueño y borrado en cascada al eliminar el documento.
  - Dos RPCs `SECURITY DEFINER` invocables por `anon` y `authenticated` (`get_shared_doc(p_token)` y `add_shared_doc_comment(p_token, p_author_name, p_body)`) que validan el token activo sin exponer `public.notes` ni requerir `service_role`.
- **Core (`packages/forge-core`):**
  - Extender `types.ts`, `note-schema.ts` y `notes-service.ts` con tipos `DocKind`, `DocStatus`, `Doc` (alias de `Note`), `DocComment`, `SharedDoc`, filtros por `kind`/`status`, default `status = 'draft'` al crear `kind = 'spec'`, control de compartir (`enableShare`, `disableShare`), gestión de comentarios (`listComments`, `resolveComment`, `deleteComment`) y llamadas a los RPCs públicos (`getSharedDoc`, `addSharedDocComment`).
- **Web autenticada (`apps/web`):**
  - Renombrar la tool `Notes` → `Docs` en `apps/web/src/lib/tools.ts`, mover la vista a `/docs` (protegida en `src/proxy.ts`) y redirigir `/notes` → `/docs` preservando query params.
  - Reemplazar el acordeón por un **workspace split-pane**: lista lateral agrupada (**Personal** + **por Proyecto**) con búsqueda y filtros (`q`, `kind`, `status`, `tag`, `project`), y panel principal de lectura/edición con renderizado Markdown, **tabla de contenidos (TOC) automática** por encabezados, toggle **Ver / Editar / Split**, selector de tipo/estado/proyecto, popover de compartir (`/s/[token]`, activar/desactivar, copiar, regenerar) y panel de comentarios con resolver/reabrir/borrar.
  - Integración en proyectos: nueva ruta `/dev-board/[projectId]/docs` con navegación desde `ProjectBoardHeader` (junto a `Board` y `Analytics`), reutilizando la misma vista filtrada al proyecto y preseleccionando `projectId` al crear docs nuevos.
- **Vista pública compartida (`apps/web/src/app/s/[token]`):**
  - Página pública sin autenticación ni sidebar de Forge que muestra el documento en modo lectura con Markdown renderizado, badge de tipo/estado, TOC automático, lista de comentarios y formulario simple (`nombre` + `comentario`) para clientes.
  - Respuesta `404` cuando el token no existe o el compartir fue desactivado/regenerado.
- **CLI (`apps/cli`):**
  - Comando principal `forge-cli doc` (`list`, `get`, `add`, `update`, `delete`, `share`, `comments`) con soporte de `--kind`, `--status`, `--enable`, `--disable`, `--regenerate` y salida texto/JSON; mantener `forge-cli note` como alias de `doc` (igual que `bookmark` → `resource`).
- **MCP (`apps/mcp`) y skills:**
  - Nuevas tools: `forge_list_docs`, `forge_get_doc`, `forge_create_doc`, `forge_update_doc`, `forge_delete_doc`, `forge_share_doc`, `forge_list_doc_comments` y `forge_resolve_doc_comment`.
  - Mantener `forge_list_notes`, `forge_get_note`, `forge_create_note`, `forge_update_note` y `forge_delete_note` como alias a los mismos handlers para retrocompatibilidad.
  - Actualizar `apps/mcp/README.md` y el skill `skills/forge/forge-notes/SKILL.md`.
- **Tests** en `forge-core`, `apps/web`, `apps/cli` y `apps/mcp` sobre los *testing seams* acordados.

**Fuera de alcance (para specs futuras):**

- Editor visual de bloques tipo Notion/WYSIWYG (se usa Markdown con preview/split).
- Comentarios anclados a líneas o fragmentos específicos del texto (los comentarios son a nivel de documento).
- Botón para que el cliente cambie el estado a `approved` desde `/s/[token]` (solo el dueño cambia `status`).
- Edición o borrado de comentarios por parte del cliente anónimo, o hilos de respuestas anidadas.
- Historial de versiones o diffs de documentos.
- Subida de imágenes/archivos adjuntos o exportación a PDF/DOCX.
- Permisos multi-tenant, contraseñas o expiración automática de links compartidos.
- Edición colaborativa en tiempo real o Supabase Realtime para docs/comentarios.
- Generación automática de tickets con IA desde botones en la UI web (se mantiene el flujo *MCP-first*).

## Arquitectura y flujo

```mermaid
flowchart LR
  WebAuth["Web: /docs & /dev-board/[id]/docs"] --> WebAct["docs/actions.ts (Server Actions)"]
  WebPub["Web pública: /s/[token]"] --> PubAct["share/actions.ts (Anon Server Action)"]
  CLI["CLI: forge-cli doc (alias note)"] --> Core["packages/forge-core (notes-service)"]
  MCP["MCP: forge_*_doc (alias *_note)"] --> Core

  WebAct --> Core
  PubAct --> RPC["Supabase RPCs SECURITY DEFINER (get/add_shared_doc*)"]
  Core --> DB["Supabase: public.notes + public.note_comments (RLS)"]
  RPC --> DB
```

Resumen del flujo:
1. **Superficies autenticadas (Web, CLI, MCP):** `/docs`, `/dev-board/[projectId]/docs`, `forge-cli doc` (y alias `note`) y las tools MCP `forge_*_doc` (y alias `forge_*_note`) validan con Zod en `packages/forge-core` y operan sobre `public.notes` y `public.note_comments` bajo RLS por usuario.
2. **Compartir y controlar acceso:** el dueño activa, desactiva o regenera `share_token`/`shared_at` desde Web, CLI o MCP; desactivar o regenerar invalida el link anterior de inmediato.
3. **Acceso público del cliente (`/s/[token]`):** la ruta pública (excluida de `protectedPathPrefixes` en `apps/web/src/proxy.ts`) consulta el documento y envía comentarios usando la clave `anon` a través de los RPCs `SECURITY DEFINER`, sin exponer `public.notes` directamente ni requerir `service_role`.

## Modelo de datos

### Migración Supabase

Nueva migración: `supabase/migrations/<timestamp>_docs_and_specs.sql`.

```sql
-- 1. Evolución de public.notes (sin pérdida de datos existentes)
ALTER TABLE public.notes
  ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'note'
    CHECK (kind IN ('note', 'spec', 'meeting', 'decision')),
  ADD COLUMN IF NOT EXISTS status TEXT NULL
    CHECK (status IS NULL OR status IN ('draft', 'in_review', 'approved')),
  ADD COLUMN IF NOT EXISTS share_token TEXT NULL
    CHECK (share_token IS NULL OR char_length(share_token) BETWEEN 32 AND 64),
  ADD COLUMN IF NOT EXISTS shared_at TIMESTAMPTZ NULL;

CREATE INDEX IF NOT EXISTS notes_user_id_kind_idx
  ON public.notes (user_id, kind, updated_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS notes_share_token_unique_idx
  ON public.notes (share_token)
  WHERE share_token IS NOT NULL;

-- 2. Comentarios de revisión sobre documentos
CREATE TABLE IF NOT EXISTS public.note_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  note_id UUID NOT NULL REFERENCES public.notes(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL CHECK (char_length(trim(author_name)) BETWEEN 2 AND 80),
  body TEXT NOT NULL CHECK (char_length(trim(body)) BETWEEN 1 AND 4000),
  resolved_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS note_comments_note_id_created_at_idx
  ON public.note_comments (note_id, created_at ASC);

CREATE INDEX IF NOT EXISTS note_comments_user_id_idx
  ON public.note_comments (user_id);
```

Seguridad y RPCs en la misma migración:
- **`public.note_comments` RLS:** habilitado con políticas `note_comments_{select,insert,update,delete}_own` usando `user_id = (SELECT auth.uid())`; `GRANT SELECT, INSERT, UPDATE, DELETE ON public.note_comments TO authenticated;`. Trigger `note_comments_prevent_user_change` reutilizando `public.prevent_user_id_change()`.
- **`public.get_shared_doc(p_token TEXT) RETURNS JSONB` (`SECURITY DEFINER`, `SET search_path = ''`):**
  - Busca en `public.notes` donde `share_token = p_token AND shared_at IS NOT NULL`, haciendo `LEFT JOIN public.dev_board_projects` para obtener `project_name`.
  - Si no existe, devuelve `NULL`.
  - Si existe, devuelve `{ id, title, content, kind, status, tags, projectName, updatedAt, comments: [{ id, authorName, body, resolvedAt, createdAt }] }` ordenado por `created_at ASC` (sin `user_id`).
  - `GRANT EXECUTE ON FUNCTION public.get_shared_doc(TEXT) TO anon, authenticated;`.
- **`public.add_shared_doc_comment(p_token TEXT, p_author_name TEXT, p_body TEXT) RETURNS JSONB` (`SECURITY DEFINER`, `SET search_path = ''`):**
  - Valida que `p_token` corresponda a una nota con `shared_at IS NOT NULL` (si no, `RAISE EXCEPTION 'Shared document not found.'`).
  - Hace `trim` y valida `author_name` (2–80 chars) y `body` (1–4000 chars).
  - Inserta en `public.note_comments` con `user_id = note.user_id` y devuelve `{ id, noteId, authorName, body, resolvedAt, createdAt }`.
  - `GRANT EXECUTE ON FUNCTION public.add_shared_doc_comment(TEXT, TEXT, TEXT) TO anon, authenticated;`.

### Tipos en `packages/forge-core/src/types.ts`

```ts
export const DOC_KINDS = ["note", "spec", "meeting", "decision"] as const;
export type DocKind = (typeof DOC_KINDS)[number];

export const DOC_STATUSES = ["draft", "in_review", "approved"] as const;
export type DocStatus = (typeof DOC_STATUSES)[number];

export interface Note {
  id: string;
  title: string;
  content: string; // markdown
  tags: string[];
  projectId: string | null;
  kind: DocKind;
  status: DocStatus | null;
  shareToken: string | null;
  sharedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type Doc = Note;

export interface NoteCreateInput {
  title: string;
  content: string;
  tags: string[];
  projectId?: string | null;
  kind?: DocKind; // default "note"
  status?: DocStatus | null; // default "draft" si kind === "spec", si no null
}

export type NoteUpdateInput = Partial<NoteCreateInput>; // al menos un campo

export interface NoteListOptions extends ListOptions {
  q?: string;
  tag?: string;
  projectId?: string;
  kind?: DocKind;
  status?: DocStatus;
}

export interface DocComment {
  id: string;
  noteId: string;
  authorName: string;
  body: string;
  resolvedAt: string | null;
  createdAt: string;
}

export interface SharedDoc {
  id: string;
  title: string;
  content: string;
  kind: DocKind;
  status: DocStatus | null;
  tags: string[];
  projectName: string | null;
  updatedAt: string;
  comments: Omit<DocComment, "noteId">[];
}
```

Reglas de negocio:
- Al crear un doc con `kind = 'spec'` y sin `status` explícito, el schema Zod asigna `status = 'draft'`; para `note`, `meeting` y `decision` queda `null` salvo que se envíe explícitamente.
- `enableShare(id, { regenerate?: boolean })`: si ya tiene `shareToken` y `regenerate` es falso, conserva el token y actualiza `shared_at = now()`; si no tiene token o `regenerate` es verdadero, genera 48 caracteres hex con `crypto.getRandomValues(new Uint8Array(24))` y actualiza `share_token` + `shared_at = now()`.
- `disableShare(id)`: establece `shared_at = null` (mientras `shared_at IS NULL`, los RPCs públicos responden como no encontrado).
- `list` ordena por `updated_at DESC` (documentos editados recientemente arriba).

## Plan de implementación

### Grupo 1 — Migración Supabase y `packages/forge-core`

- [x] 1.1 Crear `supabase/migrations/<timestamp>_docs_and_specs.sql` con las columnas `kind`, `status`, `share_token`, `shared_at` en `public.notes`, la tabla `public.note_comments` (índices, trigger `prevent_user_id_change`, RLS, `GRANT`) y los RPCs `SECURITY DEFINER` `public.get_shared_doc` y `public.add_shared_doc_comment`.
- [x] 1.2 Extender `packages/forge-core/src/types.ts` con `DOC_KINDS`, `DocKind`, `DOC_STATUSES`, `DocStatus`, campos nuevos en `Note`/`NoteCreateInput`/`NoteListOptions`, alias `Doc`, `DocComment` y `SharedDoc`.
- [x] 1.3 Actualizar `packages/forge-core/src/note-schema.ts` para validar `kind`, `status` (con default `'draft'` si `kind === 'spec'` al crear), `noteCommentCreateSchema` y `shareTokenSchema`.
- [x] 1.4 Extender `packages/forge-core/src/notes-service.ts` (`list` con `kind`/`status` y orden `updated_at DESC`, `create`/`update`, `enableShare`/`disableShare` con token de 48 chars hex vía `crypto.getRandomValues`, `listComments`/`resolveComment`/`deleteComment`, `getSharedDoc`, `addSharedDocComment`) y exportar todo desde `packages/forge-core/src/index.ts`.
- [x] 1.5 Añadir tests en `packages/forge-core/tests/` cubriendo defaults de `kind`/`status`, filtros combinados, generación/revocación de `shareToken`, gestión de comentarios y RPCs públicos.

### Grupo 2 — Web: rutas `/docs`, redirect `/notes`, TOC y Server Actions

- [x] 2.1 Actualizar `apps/web/src/lib/tools.ts` (`Notes` → `Docs` en `/docs`) y `apps/web/src/proxy.ts` (agregar `/docs` a `protectedPathPrefixes` manteniendo `/s/*` público).
- [x] 2.2 Crear el parser de encabezados Markdown (`apps/web/src/features/notes/utils/extract-headings.ts`) para generar el TOC (`id`, `text`, `level` H1–H3) con slugs estables y tests unitarios colocados.
- [x] 2.3 Extender `apps/web/src/features/notes/schemas/note-filters.ts`, `note-schema.ts`, `services/notes-service.ts` y `actions.ts` para soportar `kind`, `status`, `doc` seleccionado en URL, `enableShareAction`, `disableShareAction`, `resolveCommentAction` y `deleteCommentAction` con revalidación de `/docs` y `/dev-board/[projectId]/docs`.
- [x] 2.4 Crear las rutas `apps/web/src/app/(authenticated)/docs/` (`page.tsx`, `loading.tsx`, `error.tsx`) y convertir `apps/web/src/app/(authenticated)/notes/page.tsx` en un redirect a `/docs` preservando query params.
- [x] 2.5 Añadir tests colocados para filtros (`kind`, `status`, `project`, `tag`, `q`), `extract-headings.ts` y las nuevas Server Actions.

### Grupo 3 — Web: workspace split-pane, editor con TOC, compartir y comentarios

- [x] 3.1 Construir el sidebar de documentos (`docs-sidebar.tsx`) agrupado por **Personal** y **por Proyecto**, con búsqueda, filtros (`kind`, `status`, `tag`) y badges de tipo/estado/compartido.
- [x] 3.2 Construir el visor/editor principal (`doc-workspace.tsx` y `doc-editor.tsx`) reemplazando el `Accordion`: cabecera con título, selector de `kind`, `status`, `project` y tags, toggle **Ver / Editar / Split**, renderizado Markdown con anclas de encabezados y rail lateral de **TOC automático**.
- [x] 3.3 Construir el popover de compartir (`doc-share-popover.tsx`: activar/desactivar, copiar URL `/s/[token]`, regenerar token con confirmación) y el panel de comentarios (`doc-comments-panel.tsx`: listar, resolver/reabrir y borrar).
- [x] 3.4 Integrar el workspace completo en `apps/web/src/features/notes/notes.tsx` (soporte responsive en pantallas estrechas) y añadir tests de componentes para toolbar/filtros, estados vacíos y acciones de compartir/comentarios.

### Grupo 4 — Web: integración en Proyectos (`/dev-board/[projectId]/docs`)

- [x] 4.1 Añadir enlace/pestaña **Docs** en `apps/web/src/features/dev-board/components/project-board-header.tsx` hacia `/dev-board/${project.id}/docs` (junto a `Analytics`).
- [x] 4.2 Crear `apps/web/src/app/(authenticated)/dev-board/[projectId]/docs/` (`page.tsx`, `loading.tsx`, `error.tsx`) cargando los docs del proyecto con encabezado consistente (navegación directa a `Board` y `Analytics`) y reutilizando el workspace con `projectId` preseleccionado al crear documentos.
- [x] 4.3 Añadir test de página para `/dev-board/[projectId]/docs` verificando carga filtrada por proyecto y 404 para proyectos inexistentes.

### Grupo 5 — Web pública: vista compartida `/s/[token]`

- [x] 5.1 Crear la Server Action pública (`apps/web/src/features/notes/share-actions.ts`) que valida `authorName` y `body` con `noteCommentCreateSchema` e invoca `addSharedDocComment` vía cliente anon de Supabase, revalidando `/s/[token]`.
- [x] 5.2 Crear `apps/web/src/app/s/[token]/page.tsx` y `not-found.tsx`: carga `getSharedDoc(token)` (si devuelve `null`, llama `notFound()`), renderiza vista limpia sin sidebar con badge de `kind`/`status`, proyecto, Markdown con TOC automático, comentarios existentes (mostrando estado resuelto) y formulario cliente (`doc-public-comment-form.tsx`).
- [x] 5.3 Añadir tests colocados para `share-actions.ts` y la página `/s/[token]` (token válido, token revocado/inexistente → `notFound()`, validación de comentario vacío o nombre corto).

### Grupo 6 — Paridad CLI, MCP y documentación

- [x] 6.1 Crear `apps/cli/src/commands/doc.ts` (`list`, `get`, `add`, `update`, `delete`, `share`, `comments`) con flags `--kind`, `--status`, `--enable`, `--disable`, `--regenerate`, `--resolve`/`--reopen`; registrar `doc` y alias `note` en `apps/cli/src/main.ts`, actualizar `apps/cli/src/format.ts` y añadir tests en `apps/cli/tests/`.
- [x] 6.2 Actualizar `apps/mcp/src/tool-schemas.ts`, `apps/mcp/src/tools.ts`, `apps/mcp/src/index.ts` y `apps/mcp/tests/helpers/mock-services.ts` para registrar `forge_list_docs`, `forge_get_doc`, `forge_create_doc`, `forge_update_doc`, `forge_delete_doc`, `forge_share_doc`, `forge_list_doc_comments` y `forge_resolve_doc_comment`, manteniendo las 5 tools `forge_*_note` como alias.
- [x] 6.3 Añadir tests en `apps/mcp/tests/` para las nuevas tools y la paridad de los alias `forge_*_note`.
- [x] 6.4 Actualizar `apps/mcp/README.md` y `skills/forge/forge-notes/SKILL.md` documentando `doc` / `forge_*_doc`, tipos (`note | spec | meeting | decision`), estados (`draft | in_review | approved`), compartir y lectura/resolución de comentarios.

## Criterios de aceptación

**Testing seams:**
- `packages/forge-core`: `parseNoteCreateInput`, `parseNoteUpdateInput`, `noteCommentCreateSchema` y `createNotesService` (con cliente Supabase mockeado) — cubren defaults de `kind`/`status`, filtros, generación/revocación de `shareToken`, gestión de comentarios y llamadas RPC; dejan fuera la ejecución real de políticas RLS en Postgres.
- `apps/web`: `extractHeadings`, `note-filters`, Server Actions (`actions.ts` y `share-actions.ts`) y renderizado de `/s/[token]` y `/dev-board/[projectId]/docs` — cubren generación de TOC, persistencia de filtros en URL, validación de formularios públicos y manejo de `404`; dejan fuera el comportamiento visual de scroll/responsive en navegador real.
- `apps/cli` y `apps/mcp`: subcomandos `doc` / alias `note`, formatters y handlers MCP (`forge_*_doc` + alias `forge_*_note`) — cubren paridad de argumentos, formato JSON/texto y mapeo de errores (`toToolError`).

**Checklist:**

- [x] La migración agrega `kind`, `status`, `share_token` y `shared_at` en `public.notes` sin perder notas existentes (las existentes quedan con `kind = 'note'` y `status = NULL`).
- [x] `public.note_comments` tiene RLS por usuario dueño y `ON DELETE CASCADE` al borrar el documento; un usuario no puede leer, resolver ni borrar comentarios de otro.
- [x] Al crear un documento con `kind = 'spec'` y sin `status`, el schema asigna `status = 'draft'`; al crear `note`, `meeting` o `decision` sin `status`, queda en `null`.
- [x] `/docs` aparece como **Docs** en el sidebar y la Command Palette, está protegido por `src/proxy.ts` y redirige a `/login` sin sesión; visitar `/notes` redirige a `/docs` preservando query params.
- [x] En `/docs`, la barra lateral agrupa documentos en **Personal** y **por Proyecto**, y los filtros (`q`, `kind`, `status`, `tag`, `project`) viven en `searchParams` y sobreviven al recargar.
- [x] El panel principal permite alternar **Ver / Editar / Split**, renderiza Markdown con anclas y genera un TOC automático para encabezados H1–H3 (cuando no hay encabezados, el TOC no se muestra).
- [x] Desde `/dev-board/[projectId]` existe acceso directo a `/dev-board/[projectId]/docs`, que muestra solo los docs de ese proyecto y preselecciona `projectId` al crear uno nuevo.
- [x] Activar compartir genera un `share_token` único de 48 caracteres hex y habilita `/s/[token]`; regenerar el token o desactivar compartir hace que el enlace anterior devuelva `404` inmediatamente.
- [x] **CUANDO** un cliente sin sesión abre `/s/[token]` con un token activo **ENTONCES** ve el documento en solo lectura con TOC y comentarios, **SIN** acceso a rutas privadas ni exposición de `user_id`.
- [x] **CUANDO** un cliente envía un comentario válido (`authorName` 2–80 chars, `body` 1–4000 chars) en `/s/[token]` **ENTONCES** aparece en la vista pública y en el panel de comentarios de Forge, donde el dueño puede marcarlo como resuelto, reabrirlo o eliminarlo.
- [x] **CUANDO** un cliente envía un comentario con `authorName` vacío (<2 chars) o `body` vacío, o intenta comentar sobre un token revocado/inexistente **ENTONCES** la acción rechaza la solicitud con mensaje claro y no inserta filas.
- [x] `forge-cli doc list|get|add|update|delete|share|comments` funciona en texto y `--json`, y `forge-cli note ...` opera como alias idéntico.
- [x] Las 8 tools MCP (`forge_list_docs`, `forge_get_doc`, `forge_create_doc`, `forge_update_doc`, `forge_delete_doc`, `forge_share_doc`, `forge_list_doc_comments`, `forge_resolve_doc_comment`) están registradas y validadas, y las 5 tools `forge_*_note` siguen funcionando como alias.
- [x] `pnpm lint`, `pnpm test`, `pnpm build` y `pnpm --filter @forge/mcp typecheck` pasan sin errores.

## Decisiones

- **Sí:** mantener la tabla `public.notes` en Postgres extendiéndola con columnas nuevas (`kind`, `status`, `share_token`, `shared_at`). Evita migraciones destructivas, renombrados de FKs/policies y mantiene intactas las notas existentes.
- **No:** crear una tabla nueva `public.docs` paralela a `public.notes`. Duplicaría CRUD, búsqueda y mantenimiento sin aporte funcional.
- **Sí:** evolucionar el nombre visible a **Docs** (`/docs` con redirect desde `/notes`), `forge-cli doc` (alias `note`) y `forge_*_doc` en MCP (alias `forge_*_note`). Alinea la nomenclatura al nuevo rol sin romper scripts, skills ni agentes ya configurados.
- **Sí:** usar RPCs `SECURITY DEFINER` (`get_shared_doc`, `add_shared_doc_comment`) con `SET search_path = ''` para `/s/[token]`. `apps/web` solo usa la clave `anon` de Supabase; los RPCs validan el token exacto sin abrir `public.notes` a lectura pública ni introducir `service_role` en Next.js.
- **No:** usar `SUPABASE_SERVICE_ROLE_KEY` en `apps/web` o políticas RLS públicas sobre `public.notes`. Aumentaría innecesariamente la superficie de exposición.
- **Sí:** `status` opcional (`NULL` por defecto en `note`/`meeting`/`decision`, `'draft'` por defecto al crear `spec`). Evita ensuciar notas rápidas con badges innecesarios mientras asegura el flujo `draft → in_review → approved` en toda spec.
- **No:** permitir que el cliente marque `approved` desde `/s/[token]`. El control del estado queda exclusivamente en el dueño; el cliente da feedback o visto bueno en los comentarios.
- **Sí:** layout split-pane (sidebar agrupado Personal + Proyectos + visor/editor Markdown con Ver/Editar/Split y TOC automático) reutilizado en `/dev-board/[projectId]/docs`. Reemplaza la fricción del acordeón y evita tener que saltar de pestaña para revisar specs de un proyecto.
- **No:** editor visual WYSIWYG por bloques (Tiptap/BlockNote). Agrega peso de bundle y fricción con el flujo *MCP/CLI-first* donde agentes leen y escriben Markdown puro.
- **Sí:** generar `share_token` con Web Crypto (`crypto.getRandomValues`, 48 chars hex). Mantiene `packages/forge-core` libre de `node:*` y funciona idéntico en Node, Cloudflare Workers y navegador.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Spam o abuso en `add_shared_doc_comment` al ser público | Token de 192 bits (48 chars hex, no enumerable), validación estricta de longitud en Zod y Postgres (`2–80` / `1–4000`), y posibilidad de desactivar o regenerar el token con un clic y borrar comentarios desde Forge. |
| Exposición accidental de datos privados en `/s/[token]` | Los RPCs `SECURITY DEFINER` fijan `SET search_path = ''`, exigen `shared_at IS NOT NULL`, devuelven solo un subconjunto explícito de campos (sin `user_id`) y nunca otorgan `SELECT` directo sobre `public.notes` a `anon`. |
| Inyección HTML/XSS al renderizar Markdown de specs | `react-markdown` sin `rehype-raw` escapa HTML crudo por defecto; los comentarios públicos se renderizan como texto plano. |
| Encabezados duplicados en el TOC automático | `extractHeadings` desambigua slugs repetidos con sufijo incremental (`-2`, `-3`) y aplica el mismo generador de `id` en el renderizado Markdown. |
| Desalineación entre `forge_*_doc` y los alias `forge_*_note` en MCP | Ambos nombres apuntan exactamente a los mismos schemas y handlers en `apps/mcp/src/tools.ts`, verificados por tests de paridad. |

## Qué **no** está en esta spec

- Editor visual de bloques tipo Notion/WYSIWYG.
- Comentarios anclados a líneas o selecciones de texto.
- Aprobación directa del documento (`status = 'approved'`) por el cliente desde `/s/[token]`.
- Edición/borrado de comentarios por el cliente anónimo o hilos anidados.
- Historial de versiones, adjuntos/imágenes o exportación a PDF/DOCX.
- Permisos multi-tenant, contraseñas o expiración automática de links.
- Supabase Realtime o botones de generación con IA dentro de la web.

Cada uno de esos puntos, si llega a necesitarse, irá en su propia spec.
