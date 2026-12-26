/**
 * Fits a Kanban board to the viewport below the app header (4rem expanded, 3rem when the
 * icon sidebar is collapsed) and page padding, leaving a slim 8px bottom margin so every
 * column scrolls internally without creating outer page scroll or excess whitespace.
 */
export const BOARD_VIEWPORT_CLASS =
  "-mb-2 h-[calc(100dvh-5.5rem)] group-has-data-[collapsible=icon]/sidebar-wrapper:h-[calc(100dvh-4.5rem)]";
