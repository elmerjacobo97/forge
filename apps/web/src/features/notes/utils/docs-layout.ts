import { BOARD_VIEWPORT_CLASS } from "@/lib/board-layout";

// Viewport minus the app header and page padding, adapting to the collapsed sidebar so
// the doc list, editor panes, preview, and comments scroll internally instead of the page.
export const DOCS_VIEWPORT_HEIGHT_CLASS = BOARD_VIEWPORT_CLASS;
