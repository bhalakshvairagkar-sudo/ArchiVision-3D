import type { SlabRect } from '@/engine/schema/types';

const EPS = 0.005;

function subtractSingleCutout(rect: SlabRect, cut: SlabRect): SlabRect[] {
  const rMinX = rect.x;
  const rMaxX = rect.x + rect.width;
  const rMinZ = rect.z;
  const rMaxZ = rect.z + rect.depth;

  const cMinX = cut.x;
  const cMaxX = cut.x + cut.width;
  const cMinZ = cut.z;
  const cMaxZ = cut.z + cut.depth;

  const ixMin = Math.max(rMinX, cMinX);
  const ixMax = Math.min(rMaxX, cMaxX);
  const izMin = Math.max(rMinZ, cMinZ);
  const izMax = Math.min(rMaxZ, cMaxZ);

  // No overlap
  if (ixMax - ixMin <= EPS || izMax - izMin <= EPS) {
    return [rect];
  }

  const parts: SlabRect[] = [];
  let idx = 0;

  const pushPart = (x0: number, z0: number, x1: number, z1: number) => {
    if (x1 - x0 > EPS && z1 - z0 > EPS) {
      parts.push({
        ...rect,
        id: `${rect.id}__p${idx++}`,
        x: x0,
        z: z0,
        width: x1 - x0,
        depth: z1 - z0,
      });
    }
  };

  // Left strip
  pushPart(rMinX, rMinZ, ixMin, rMaxZ);
  // Right strip
  pushPart(ixMax, rMinZ, rMaxX, rMaxZ);
  // Top strip (between ixMin and ixMax)
  pushPart(ixMin, rMinZ, ixMax, izMin);
  // Bottom strip (between ixMin and ixMax)
  pushPart(ixMin, izMax, ixMax, rMaxZ);

  return parts;
}

/**
 * Splits slab rectangles around rectangular cutouts (such as stairwell voids)
 * into clean, non-overlapping axis-aligned rectangles.
 */
export function subtractCutoutsFromSlabs(
  slabs: SlabRect[],
  cutouts: SlabRect[]
): SlabRect[] {
  let result = [...slabs];
  for (const cut of cutouts) {
    const next: SlabRect[] = [];
    for (const rect of result) {
      next.push(...subtractSingleCutout(rect, cut));
    }
    result = next;
  }
  return result;
}
