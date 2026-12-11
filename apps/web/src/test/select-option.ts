import { fireEvent } from "@testing-library/react";

/**
 * Base UI commits a Select/Menu item on `click` only when a `pointerdown` on the
 * same item armed it. Real browser clicks always send `pointerdown` first, but a
 * bare `fireEvent.click` does not, so the item is ignored. Dispatch both events
 * in the browser's order to exercise the same path a user does.
 */
export function clickOption(option: HTMLElement) {
  fireEvent.pointerDown(option);
  fireEvent.click(option);
}
