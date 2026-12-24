# SPEC 37 — Docs compartidos: revisión con el equipo

> **Estado:** En desarrollo
> **Depende de:** SPEC 34 — Docs & Specs
> **Fecha:** 2026-12-23
> **Objetivo:** Que cualquier documento, o un grupo de ellos, se pueda compartir con el equipo para leerlo, ver sus diagramas y comentarlo por sección, sin crear cuenta.

## Plan

1. **Diagramas:** los bloques `mermaid` se dibujan en Docs y en el enlace compartido.
2. **Enlace del proyecto:** un solo enlace con la lista de docs del proyecto marcados como compartidos.
3. **Comentarios por sección**, con opción de apagarlos por documento.
4. **Traspaso** de los 14 documentos de revisión.
5. **Editor visual** con menú `/`, guardando en Markdown.

## Decisiones

- **Sí:** el proyecto es la página central. Ya agrupa docs, así que no hacen falta carpetas ni páginas anidadas.
- **Sí:** sirve para cualquier tipo de documento, no solo specs.
- **Sí:** Mermaid 13 con `securityLevel: "strict"`; se descarga solo cuando un doc tiene un diagrama.
- **Sí:** los colores del diagrama salen de variables CSS, para seguir el tema claro u oscuro sin volver a dibujar.
- **Sí:** el enlace del proyecto (`/s/p/<token>`) solo lista docs que ya tienen su propio enlace. Apagarlo no apaga los enlaces de cada doc.
- **Sí:** cada comentario guarda el id y el título de su sección. Si el encabezado cambia después, el comentario conserva el título anterior y pierde el enlace.
- **Sí:** el título de la sección sale del documento en el servidor, no de lo que envía el lector.
- **Sí:** con los comentarios apagados, el lector no los ve ni puede escribir; el dueño y los agentes conservan los existentes. Lo comprueban los RPC, no solo la pantalla.
- **Sí:** el editor visual usa Tiptap y guarda Markdown. Los bloques que nadie toca conservan su texto exacto; solo se reescribe el bloque editado.
- **Sí:** lo que el editor no puede representar (HTML, notas al pie, enlaces por referencia) se muestra como texto protegido y se edita en modo Markdown.
- **Sí:** `Edit` es el editor visual y `Markdown` el texto. `Split` se oculta en móvil, donde no cabe en dos columnas.

## Criterios de aceptación

- [x] Un diagrama se ve en Docs y en el enlace compartido, en móvil y escritorio, en claro y oscuro.
- [x] Un diagrama con error muestra su texto y el motivo; el resto del documento se lee igual.
- [x] Un diagrama no puede ejecutar scripts en la página pública.
- [x] Un solo enlace muestra los docs compartidos de un proyecto y ninguno privado.
- [x] Un comentario indica a qué sección se refiere, y un agente puede leerlo y resolverlo.
- [x] Los comentarios se pueden apagar.
- [x] Abrir un documento en el editor visual no cambia su texto.
- [x] Editar un bloque no cambia los demás.
- [x] `/` al inicio de una línea abre la lista de bloques, con teclado y en móvil.
