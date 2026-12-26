import {
  closestCenter,
  closestCorners,
  pointerWithin,
  type CollisionDetection,
} from "@dnd-kit/core";

/**
 * Prefers sortable cards directly under the pointer over their parent column container,
 * snaps to the nearest card inside the vertical gap between cards, and falls back to
 * closestCorners when dragging with the keyboard.
 */
export const boardCollisionDetection: CollisionDetection = (args) => {
  const pointerCollisions = pointerWithin(args);
  if (pointerCollisions.length > 0) {
    const sortableCollisions = pointerCollisions.filter(
      (collision) => collision.data?.droppableContainer?.data?.current?.sortable !== undefined,
    );
    if (sortableCollisions.length > 0) return sortableCollisions;

    const columnId = pointerCollisions[0]?.id;
    const pointer = args.pointerCoordinates;
    if (columnId !== undefined && pointer !== null) {
      const columnCards = args.droppableContainers.filter(
        (container) => container.data.current?.sortable?.containerId === columnId,
      );
      if (columnCards.length > 0) {
        let minTop = Infinity;
        let maxBottom = -Infinity;
        for (const card of columnCards) {
          const rect = args.droppableRects.get(card.id);
          if (!rect) continue;
          if (rect.top < minTop) minTop = rect.top;
          if (rect.bottom > maxBottom) maxBottom = rect.bottom;
        }
        if (pointer.y >= minTop && pointer.y <= maxBottom) {
          return closestCenter({
            ...args,
            collisionRect: {
              top: pointer.y,
              bottom: pointer.y,
              left: pointer.x,
              right: pointer.x,
              width: 0,
              height: 0,
            },
            droppableContainers: columnCards,
          });
        }
      }
    }

    return pointerCollisions;
  }

  return closestCorners(args);
};
