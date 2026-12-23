# SPEC 36 — Posts: calendario de contenido

> **Estado:** En desarrollo
> **Depende de:** SPEC 18 — Servidor MCP remoto · SPEC 33 — Work Log · SPEC 35 — Today
> **Fecha:** 2026-12-23
> **Objetivo:** Planear, preparar y copiar los posts de redes desde Forge, con acceso para agentes, y reemplazar la base "Calendario de contenido TikTok" de Notion.

## Punto de partida (datos reales en Notion)

- 95 posts, todos de TikTok, en 2 cuentas: `@elmerjacobo.dev` y `@archivoemocional_`.
- Estados: 25 publicados, 59 en producción, 11 ideas. Todos tienen fecha; solo la cuenta dev usa hora.
- 35 posts siguen "En producción" con fecha anterior a hoy.
- El texto para copiar vive dentro de la página, en bloques: título, descripción, comentario fijado y ruta del archivo.
- Las skills de `tiktok-studio` leen y escriben esa base. Mientras no se cambien, los posts nuevos seguirán entrando por Notion.

## Alcance

**Incluye:**

- **Base de datos:** tabla `public.posts` con RLS por dueño, índices, `updated_at`, protección de `user_id` y Realtime. Copia el patrón de `work_logs`.
- **Core:** `post-schema.ts` y `posts-service.ts` (`list`, `get`, `create`, `update`, `delete`).
- **Web (`/posts`, "Posts" en el sidebar):**
  - **Calendar:** mes completo; arrastrar un post cambia su día. En móvil es una agenda por días.
  - **Board:** una columna por estado; arrastrar entre Idea y Scheduled cambia el estado; Published es solo de lectura.
  - Filtro por cuenta y estado, y búsqueda.
  - **Detalle:** botones para copiar título, descripción y comentario fijado, con toast; edición con botón Save.
  - Posts en la búsqueda `⌘K`.
- **CLI y MCP:** `forge-cli post` y tools `forge_list_posts`, `forge_get_post`, `forge_create_post`, `forge_update_post`, `forge_delete_post`; skill `forge-posts`.
- **Importación** de los 95 posts, de solo lectura en Notion.

**Fuera de alcance:** cambiar las skills de `tiktok-studio`, publicar en redes desde Forge, leer métricas automáticamente, subir imágenes o videos, y bases de datos genéricas estilo Notion.

## Modelo de datos: `public.posts`

| Columna                                     | Tipo                                        | Origen en Notion                                |
| ------------------------------------------- | ------------------------------------------- | ----------------------------------------------- |
| `title`                                     | texto, obligatorio                          | Tema                                            |
| `account`                                   | texto, obligatorio                          | Cuenta                                          |
| `is_scheduled`                              | sí o no                                     | TikTok (`Idea` = no, el resto = sí)             |
| `status`                                    | calculado: `idea`, `scheduled`, `published` | —                                               |
| `format`                                    | `carousel`, `video`, `both` o vacío         | Formato                                         |
| `scheduled_on`                              | fecha, opcional                             | Fecha                                           |
| `scheduled_time`                            | hora local, opcional                        | Fecha (si tiene hora)                           |
| `post_title`, `caption`, `pinned_comment`   | texto                                       | Título, Descripción y Comentario fijado         |
| `asset_path`                                | texto                                       | Ruta                                            |
| `music`, `keyword`, `context`, `source_url` | texto                                       | Música, Palabra clave, Contexto, Fuente         |
| `pillar`, `category`, `goal`                | texto                                       | Pilar, Categoría, Objetivo                      |
| `blog_status`                               | `none`, `pending`, `published`              | Blog                                            |
| `notes`                                     | Markdown                                    | El resto de la página (ángulo, ganchos, slides) |
| `views`, `likes`, `comments`, `shares`      | entero, opcional                            | Métricas                                        |

## Decisiones

- **Sí:** una sola tabla. La cuenta es un texto; una tabla de cuentas no aporta nada con dos valores.
- **Sí:** fecha y hora locales en columnas separadas. Un post sin hora no debe cambiar de día por la zona horaria.
- **Sí:** columnas propias para lo que se copia; así los botones no dependen de interpretar Markdown.
- **Sí:** tres estados: Idea, Scheduled y Published. "En producción" significaba "ya hecho y programado", que ahora es Scheduled.
- **Sí:** Published es automático. TikTok publica solo lo programado, así que la base calcula el estado con la fecha (hora de Lima). Un post sin hora pasa a Published al terminar su día.
- **Sí:** solo TikTok por ahora. Otra red se añade después, cuando exista un texto distinto que guardar.
- **No:** dependencia nueva de calendario. `date-fns`, `dnd-kit` y shadcn ya están en el proyecto.
- **No:** cambiar ahora las skills de `tiktok-studio`. Es otro repo y otro trabajo.

## Plan

1. **Datos:** migración, core y tests. La migración se aplica solo con aprobación.
2. **Web:** calendario, tablero, detalle y `⌘K`, en móvil, tablet y escritorio.
3. **Agentes:** CLI, MCP y skill `forge-posts`.
4. **Traspaso:** prueba con 3 posts, importación completa y comparación con Notion.

## Criterios de aceptación

- [ ] El calendario muestra los posts del mes en su día, y arrastrar uno guarda la fecha nueva sin tocar la hora.
- [ ] Copiar la descripción conserva saltos de línea, emojis y hashtags exactos.
- [ ] El filtro de cuenta se aplica igual en calendario y tablero, y se conserva en la URL.
- [ ] Un cambio hecho por un agente aparece en la web sin recargar.
- [ ] Hay 95 posts importados; fechas y textos coinciden con Notion, y repetir la importación no crea duplicados.
- [ ] Nada se borra ni se edita en Notion.
- [ ] Pasan tests, tipos, lint y build.

## Riesgos

| Riesgo                                                                       | Mitigación                                                                                      |
| ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Los posts antiguos usan otros encabezados ("Título TikTok" / "Title TikTok") | Reconocer ambas variantes; lo que no encaje queda completo en `notes` y se lista en el informe. |
| Las skills siguen escribiendo en Notion después de importar                  | La importación se puede repetir: añade los posts nuevos y no pisa los que se editaron en Forge. |
