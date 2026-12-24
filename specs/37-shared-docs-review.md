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

## Criterios de aceptación

- [x] Un diagrama se ve en Docs y en el enlace compartido, en móvil y escritorio, en claro y oscuro.
- [x] Un diagrama con error muestra su texto y el motivo; el resto del documento se lee igual.
- [x] Un diagrama no puede ejecutar scripts en la página pública.
- [x] Un solo enlace muestra los docs compartidos de un proyecto y ninguno privado.
- [ ] Un comentario indica a qué sección se refiere, y un agente puede leerlo y resolverlo.
- [ ] Los comentarios se pueden apagar.
