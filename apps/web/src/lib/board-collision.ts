import { closestCorners, pointerWithin, type CollisionDetection } from "@dnd-kit/core";

/** Uses the column under the pointer, or the closest one when dragging with the keyboard. */
export const boardCollisionDetection: CollisionDetection = (args) => {
  const pointerCollisions = pointerWithin(args);
  if (pointerCollisions.length > 0) return pointerCollisions;
  return closestCorners(args);
};
