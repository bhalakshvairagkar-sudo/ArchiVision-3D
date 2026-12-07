import type {
  ExteriorElement,
  ProjectSchema,
  SlabRect,
  Vec2,
  Vec3,
} from '@/engine/schema/types';

export type CardinalOrientationDeg = 0 | 90 | 180 | 270;

/**
 * Normalizes any degree angle into the nearest orthogonal cardinal orientation
 * (0, 90, 180, or 270) compatible with axis-aligned schema RoomConfig & SlabRect bounds.
 */
export function normalizeCardinalOrientation(deg: number): CardinalOrientationDeg {
  if (!Number.isFinite(deg)) return 0;
  const snapped = Math.round(deg / 90) * 90;
  const mod = ((snapped % 360) + 360) % 360;
  if (mod === 90) return 90;
  if (mod === 180) return 180;
  if (mod === 270) return 270;
  return 0;
}

function getExactCosSin(deg: CardinalOrientationDeg): { cos: number; sin: number; rad: number } {
  switch (deg) {
    case 90:
      return { cos: 0, sin: 1, rad: Math.PI / 2 };
    case 180:
      return { cos: -1, sin: 0, rad: Math.PI };
    case 270:
      return { cos: 0, sin: -1, rad: (3 * Math.PI) / 2 };
    case 0:
    default:
      return { cos: 1, sin: 0, rad: 0 };
  }
}

function roundCoord(v: number): number {
  const r = Math.round(v * 10000) / 10000;
  return Math.abs(r) < 1e-6 ? 0 : r;
}

/**
 * Rotates a 2D [x, z] coordinate around the world Y axis by right-hand Three.js convention:
 *   x' =  x * cos(theta) + z * sin(theta)
 *   z' = -x * sin(theta) + z * cos(theta)
 * Matches `group.rotation.y = theta` in Three.js and `yaw' = yaw + theta` in WalkthroughController.
 */
export function rotatePointXZ(pt: Vec2, deltaDeg: CardinalOrientationDeg): Vec2 {
  const { cos, sin } = getExactCosSin(deltaDeg);
  return [
    roundCoord(pt[0] * cos + pt[1] * sin),
    roundCoord(-pt[0] * sin + pt[1] * cos),
  ];
}

export function rotateRectBounds<
  T extends { x: number; z: number; width: number; depth: number }
>(rect: T, deltaDeg: CardinalOrientationDeg): T {
  if (deltaDeg === 0) return { ...rect };
  const p1 = rotatePointXZ([rect.x, rect.z], deltaDeg);
  const p2 = rotatePointXZ([rect.x + rect.width, rect.z + rect.depth], deltaDeg);
  const minX = Math.min(p1[0], p2[0]);
  const minZ = Math.min(p1[1], p2[1]);
  const width = roundCoord(Math.abs(p2[0] - p1[0]));
  const depth = roundCoord(Math.abs(p2[1] - p1[1]));
  return {
    ...rect,
    x: roundCoord(minX),
    z: roundCoord(minZ),
    width,
    depth,
  };
}

function wrapAngleRad(rad: number): number {
  let a = rad % (Math.PI * 2);
  if (a > Math.PI) a -= Math.PI * 2;
  if (a <= -Math.PI) a += Math.PI * 2;
  return Number(a.toFixed(6));
}

function rotateExteriorItem(
  ext: ExteriorElement,
  deltaDeg: CardinalOrientationDeg,
  rad: number
): ExteriorElement {
  const [rx, rz] = rotatePointXZ([ext.position[0], ext.position[2]], deltaDeg);
  const hasCustomRot = Math.abs(ext.rotationY ?? 0) > 1e-4;
  const swapDims = !hasCustomRot && (deltaDeg === 90 || deltaDeg === 270);
  const nextDims: Vec3 = swapDims
    ? [ext.dimensions[2], ext.dimensions[1], ext.dimensions[0]]
    : [...ext.dimensions];
  const nextRot = hasCustomRot
    ? wrapAngleRad((ext.rotationY ?? 0) + rad)
    : ext.rotationY;

  return {
    ...ext,
    position: [rx, ext.position[1], rz],
    dimensions: nextDims,
    rotationY: nextRot,
  };
}

/**
 * Rotates all spatial geometry of a ProjectSchema around the plot origin (0, 0)
 * by `deltaDeg` (orthogonal 90° increments).
 * Preserves wall openings (`offset` relative to wall.start->wall.end), stairwell alignment,
 * room bounds, furniture transforms, exterior items, and player spawn coordinates/heading.
 */
export function rotateProjectGeometry(
  project: ProjectSchema,
  deltaDeg: number,
  options?: {
    storedOrientationDeg?: number;
    preservePlotDimensions?: boolean;
  }
): ProjectSchema {
  const cardinal = normalizeCardinalOrientation(deltaDeg);
  const storedOrientationDeg = options?.storedOrientationDeg ?? cardinal;
  if (cardinal === 0) {
    return {
      ...project,
      plot: {
        ...project.plot,
        orientationDeg: storedOrientationDeg,
      },
    };
  }

  const { rad } = getExactCosSin(cardinal);
  const isQuarterTurn = cardinal === 90 || cardinal === 270;

  const nextPlot =
    !options?.preservePlotDimensions && isQuarterTurn
      ? {
          ...project.plot,
          width: project.plot.length,
          length: project.plot.width,
          orientationDeg: storedOrientationDeg,
        }
      : {
          ...project.plot,
          orientationDeg: storedOrientationDeg,
        };

  const [spawnX, spawnZ] = rotatePointXZ(
    [project.spawnPoint[0], project.spawnPoint[2]],
    cardinal
  );

  return {
    ...project,
    plot: nextPlot,
    floors: project.floors.map((fl) => ({
      ...fl,
      slabs: fl.slabs.map((s) => rotateRectBounds<SlabRect>(s, cardinal)),
      cutouts: fl.cutouts.map((c) => rotateRectBounds<SlabRect>(c, cardinal)),
    })),
    rooms: project.rooms.map((r) => ({
      ...r,
      bounds: rotateRectBounds(r.bounds, cardinal),
    })),
    walls: project.walls.map((w) => ({
      ...w,
      start: rotatePointXZ(w.start, cardinal),
      end: rotatePointXZ(w.end, cardinal),
    })),
    stairs: project.stairs.map((st) => ({
      ...st,
      start: rotatePointXZ(st.start, cardinal),
      direction: rotatePointXZ(st.direction, cardinal),
    })),
    furniture: project.furniture.map((f) => {
      const [fx, fz] = rotatePointXZ([f.position[0], f.position[2]], cardinal);
      return {
        ...f,
        position: [fx, f.position[1], fz],
        rotationY: wrapAngleRad(f.rotationY + rad),
      };
    }),
    fixtures: project.fixtures.map((fx) => {
      const [px, pz] = rotatePointXZ([fx.position[0], fx.position[2]], cardinal);
      return {
        ...fx,
        position: [px, fx.position[1], pz],
        rotationY: wrapAngleRad(fx.rotationY + rad),
      };
    }),
    exterior: project.exterior.map((ext) => rotateExteriorItem(ext, cardinal, rad)),
    spawnPoint: [spawnX, project.spawnPoint[1], spawnZ],
    spawnYaw: wrapAngleRad(project.spawnYaw + rad),
  };
}
