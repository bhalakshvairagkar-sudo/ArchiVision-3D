import type {
  FurnitureItem,
  ProjectSchema,
  RoomConfig,
} from '@/engine/schema/types';

export interface PlacementWarning {
  code: 'outside-room' | 'intersects-furniture' | 'intersects-wall';
  message: string;
}

export interface AABB2D {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export function snapCoordinate(value: number, step: number): number {
  if (step <= 0) return value;
  return Math.round(value / step) * step;
}

/**
 * Computes axis-aligned 2D XZ bounding box for a rotated rectangular furniture item.
 */
export function getFurnitureAABB(item: FurnitureItem): AABB2D {
  const [w, , d] = item.dimensions;
  const cos = Math.abs(Math.cos(item.rotationY));
  const sin = Math.abs(Math.sin(item.rotationY));
  const halfX = (w * cos + d * sin) * 0.5;
  const halfZ = (w * sin + d * cos) * 0.5;
  return {
    minX: item.position[0] - halfX,
    maxX: item.position[0] + halfX,
    minZ: item.position[2] - halfZ,
    maxZ: item.position[2] + halfZ,
  };
}

function boxesOverlap2D(a: AABB2D, b: AABB2D, margin = 0.03): boolean {
  return (
    a.minX < b.maxX - margin &&
    a.maxX > b.minX + margin &&
    a.minZ < b.maxZ - margin &&
    a.maxZ > b.minZ + margin
  );
}

/**
 * Checks whether a furniture item is inside a valid room on its floor
 * and whether it intersects other collidable furniture or walls.
 */
export function checkFurniturePlacement(
  item: FurnitureItem,
  project: ProjectSchema
): PlacementWarning[] {
  const warnings: PlacementWarning[] = [];
  const box = getFurnitureAABB(item);

  // 1. Room boundary check against floor rooms
  const floorRooms = project.rooms.filter((r) => r.floorId === item.floorId);
  const insideAnyRoom = floorRooms.some((r) => {
    const tol = 0.08;
    return (
      box.minX >= r.bounds.x - tol &&
      box.maxX <= r.bounds.x + r.bounds.width + tol &&
      box.minZ >= r.bounds.z - tol &&
      box.maxZ <= r.bounds.z + r.bounds.depth + tol
    );
  });

  if (!insideAnyRoom) {
    warnings.push({
      code: 'outside-room',
      message: `"${item.name}" extends outside room boundaries.`,
    });
  }

  // 2. Furniture-to-furniture intersection check (only for collidable items)
  if (item.collidable) {
    for (const other of project.furniture) {
      if (other.id === item.id || !other.collidable) continue;
      if (other.floorId !== item.floorId) continue;
      const otherBox = getFurnitureAABB(other);
      if (boxesOverlap2D(box, otherBox, 0.04)) {
        warnings.push({
          code: 'intersects-furniture',
          message: `"${item.name}" intersects "${other.name}".`,
        });
        break;
      }
    }
  }

  // 3. Wall intersection check on axis-aligned walls
  const floorWalls = project.walls.filter((w) => w.floorId === item.floorId);
  for (const wall of floorWalls) {
    const wMinX = Math.min(wall.start[0], wall.end[0]) - wall.thickness * 0.5;
    const wMaxX = Math.max(wall.start[0], wall.end[0]) + wall.thickness * 0.5;
    const wMinZ = Math.min(wall.start[1], wall.end[1]) - wall.thickness * 0.5;
    const wMaxZ = Math.max(wall.start[1], wall.end[1]) + wall.thickness * 0.5;
    // Only check axis-aligned walls directly with strict interior overlap margin
    const isAxisAligned =
      Math.abs(wall.start[0] - wall.end[0]) < 0.05 ||
      Math.abs(wall.start[1] - wall.end[1]) < 0.05;
    if (
      isAxisAligned &&
      boxesOverlap2D(box, { minX: wMinX, maxX: wMaxX, minZ: wMinZ, maxZ: wMaxZ }, 0.05)
    ) {
      warnings.push({
        code: 'intersects-wall',
        message: `"${item.name}" overlaps "${wall.name}".`,
      });
      break;
    }
  }

  return warnings;
}

/**
 * Finds the room containing the item center on its floor, if any.
 */
export function detectContainingRoom(
  item: FurnitureItem,
  rooms: RoomConfig[]
): RoomConfig | undefined {
  return rooms.find(
    (r) =>
      r.floorId === item.floorId &&
      item.position[0] >= r.bounds.x &&
      item.position[0] <= r.bounds.x + r.bounds.width &&
      item.position[2] >= r.bounds.z &&
      item.position[2] <= r.bounds.z + r.bounds.depth
  );
}
