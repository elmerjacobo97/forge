import { describe, expect, it } from "vitest";
import type { ClientRect, DroppableContainer } from "@dnd-kit/core";

import { boardCollisionDetection } from "./board-collision";

function rect(top: number, height: number, left = 0, width = 280): ClientRect {
  return {
    top,
    left,
    width,
    height,
    bottom: top + height,
    right: left + width,
  };
}

function container(id: string, sortableContainerId?: string): DroppableContainer {
  return {
    id,
    key: id,
    disabled: false,
    node: { current: null },
    rect: { current: null },
    data: {
      current: sortableContainerId ? { sortable: { containerId: sortableContainerId } } : {},
    },
  } as unknown as DroppableContainer;
}

describe("boardCollisionDetection", () => {
  const column = container("validation");
  const cardA = container("card-a", "validation");
  const cardB = container("card-b", "validation");
  const droppableContainers = [column, cardA, cardB];
  const droppableRects = new Map<string, ClientRect>([
    ["validation", rect(0, 500)],
    ["card-a", rect(40, 80)],
    ["card-b", rect(128, 80)],
  ]);

  function detect(pointerY: number | null) {
    return boardCollisionDetection({
      active: { id: "dragged" } as never,
      collisionRect: rect(pointerY ?? 150, 80),
      droppableRects,
      droppableContainers,
      pointerCoordinates: pointerY === null ? null : { x: 100, y: pointerY },
    });
  }

  it("prefers a sortable card over its parent column when both contain the pointer", () => {
    const collisions = detect(150);

    expect(collisions[0]?.id).toBe("card-b");
  });

  it("snaps to the nearest card when the pointer is in the gap between cards", () => {
    const collisions = detect(123);

    expect(collisions[0]?.id).toBe("card-a");
  });

  it("returns the column container when the pointer is in empty space outside the cards", () => {
    const collisions = detect(300);

    expect(collisions[0]?.id).toBe("validation");
  });

  it("falls back to closestCorners when keyboard dragging without pointer coordinates", () => {
    const collisions = detect(null);

    expect(collisions.length).toBeGreaterThan(0);
  });
});
