import type {
  FurnitureItem,
  OpeningConfig,
  ProjectSchema,
  RoomConfig,
  WallConfig,
} from './types';

export type ValidationCategory =
  | 'plot'
  | 'floor'
  | 'room'
  | 'wall'
  | 'opening'
  | 'stair'
  | 'furniture';

export interface ValidationIssue {
  severity: 'error' | 'warning';
  entityId: string;
  message: string;
  code?: string;
  category?: ValidationCategory;
}

export function wallLength(wall: WallConfig): number {
  const dx = wall.end[0] - wall.start[0];
  const dz = wall.end[1] - wall.start[1];
  return Math.hypot(dx, dz);
}

function segmentParameters(
  w1: WallConfig,
  w2: WallConfig
): { kind: 'cross' | 'colinear-overlap' | 'none'; overlapLen?: number; t?: number; u?: number } {
  const x1 = w1.start[0];
  const z1 = w1.start[1];
  const x2 = w1.end[0];
  const z2 = w1.end[1];
  const x3 = w2.start[0];
  const z3 = w2.start[1];
  const x4 = w2.end[0];
  const z4 = w2.end[1];

  const rX = x2 - x1;
  const rZ = z2 - z1;
  const sX = x4 - x3;
  const sZ = z4 - z3;
  const denom = rX * sZ - rZ * sX;
  const qpx = x3 - x1;
  const qpz = z3 - z1;

  if (Math.abs(denom) < 1e-5) {
    // Parallel: check perpendicular distance
    const rLen = Math.hypot(rX, rZ);
    if (rLen < 1e-5) return { kind: 'none' };
    const perpDist = Math.abs(qpx * rZ - qpz * rX) / rLen;
    if (perpDist > 0.08) return { kind: 'none' };

    const ux = rX / rLen;
    const uz = rZ / rLen;
    const t0 = 0;
    const t1 = rLen;
    const p3 = qpx * ux + qpz * uz;
    const p4 = (x4 - x1) * ux + (z4 - z1) * uz;
    const minP = Math.min(p3, p4);
    const maxP = Math.max(p3, p4);
    const overlapLen = Math.min(t1, maxP) - Math.max(t0, minP);
    if (overlapLen > 0.25) {
      return { kind: 'colinear-overlap', overlapLen };
    }
    return { kind: 'none' };
  }

  const t = (qpx * sZ - qpz * sX) / denom;
  const u = (qpx * rZ - qpz * rX) / denom;
  // Exclude T-junctions & L-corners at endpoints
  if (t > 0.08 && t < 0.92 && u > 0.08 && u < 0.92) {
    return { kind: 'cross', t, u };
  }
  return { kind: 'none' };
}

function getFurnitureHalfExtents(item: FurnitureItem): { halfX: number; halfZ: number } {
  const c = Math.abs(Math.cos(item.rotationY));
  const s = Math.abs(Math.sin(item.rotationY));
  const hw = item.dimensions[0] * 0.5;
  const hd = item.dimensions[2] * 0.5;
  return {
    halfX: hw * c + hd * s,
    halfZ: hw * s + hd * c,
  };
}

function isBoxInsideRoom(
  cx: number,
  cz: number,
  halfX: number,
  halfZ: number,
  room: RoomConfig,
  tol = 0.08
): boolean {
  return (
    cx - halfX >= room.bounds.x - tol &&
    cx + halfX <= room.bounds.x + room.bounds.width + tol &&
    cz - halfZ >= room.bounds.z - tol &&
    cz + halfZ <= room.bounds.z + room.bounds.depth + tol
  );
}

/**
 * Validates architectural geometry, floor elevations, wall/opening topology,
 * stair alignments, doorway clearances, and furniture room containment.
 * Distinguishes blocking schema/geometry errors from ergonomic/clearance warnings.
 * Note: Performs geometric & ergonomic verification only — does not assert
 * compliance with statutory local building codes.
 */
export function validateProjectSchema(project: ProjectSchema): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const floorMap = new Map(project.floors.map((f) => [f.id, f]));
  const wallMap = new Map(project.walls.map((w) => [w.id, w]));
  const roomMap = new Map(project.rooms.map((r) => [r.id, r]));

  // 1. Plot bounds & orientation check
  if (project.plot.width <= 0 || project.plot.length <= 0) {
    issues.push({
      severity: 'error',
      entityId: project.id,
      code: 'plot-non-positive',
      category: 'plot',
      message: 'Plot width and length must be positive.',
    });
  }

  const rotMod = Math.abs(project.plot.orientationDeg % 90);
  if (rotMod > 0.5 && Math.abs(rotMod - 90) > 0.5) {
    issues.push({
      severity: 'warning',
      entityId: project.id,
      code: 'non-orthogonal-orientation',
      category: 'plot',
      message: `Site orientation (${project.plot.orientationDeg}°) is non-orthogonal; AABB structural rooms align to 90° cardinal steps.`,
    });
  }

  // 2. Floor elevation & vertical stack consistency
  const seenLevelIdx = new Set<number>();
  const sortedFloors = [...project.floors].sort((a, b) => a.levelIndex - b.levelIndex);
  for (const floor of sortedFloors) {
    if (seenLevelIdx.has(floor.levelIndex)) {
      issues.push({
        severity: 'error',
        entityId: floor.id,
        code: 'duplicate-floor-level',
        category: 'floor',
        message: `Floor "${floor.name}" duplicates levelIndex ${floor.levelIndex}.`,
      });
    }
    seenLevelIdx.add(floor.levelIndex);

    if (floor.ceilingHeight <= 1.8) {
      issues.push({
        severity: 'error',
        entityId: floor.id,
        code: 'invalid-ceiling-height',
        category: 'floor',
        message: `Floor "${floor.name}" ceiling height (${floor.ceilingHeight}m) is below minimum 1.8m.`,
      });
    } else if (floor.ceilingHeight < 2.2) {
      issues.push({
        severity: 'warning',
        entityId: floor.id,
        code: 'low-ceiling-height',
        category: 'floor',
        message: `Floor "${floor.name}" ceiling height (${floor.ceilingHeight}m) is below recommended 2.2m headroom.`,
      });
    }
  }

  for (let i = 1; i < sortedFloors.length; i++) {
    const lower = sortedFloors[i - 1];
    const upper = sortedFloors[i];
    if (upper.elevation <= lower.elevation) {
      issues.push({
        severity: 'error',
        entityId: upper.id,
        code: 'floor-elevation-inverted',
        category: 'floor',
        message: `Floor "${upper.name}" elevation (${upper.elevation}m) must exceed "${lower.name}" (${lower.elevation}m).`,
      });
    } else {
      const expectedUpperElev = lower.elevation + lower.ceilingHeight + lower.slabThickness;
      const delta = upper.elevation - expectedUpperElev;
      if (delta < -0.1) {
        issues.push({
          severity: 'error',
          entityId: upper.id,
          code: 'floor-elevation-clash',
          category: 'floor',
          message: `Floor "${upper.name}" (${upper.elevation.toFixed(2)}m) encroaches into "${lower.name}" ceiling soffit (${expectedUpperElev.toFixed(2)}m).`,
        });
      } else if (Math.abs(delta) > 0.2) {
        issues.push({
          severity: 'warning',
          entityId: upper.id,
          code: 'floor-elevation-gap',
          category: 'floor',
          message: `Floor "${upper.name}" elevation differs from "${lower.name}" top slab height by ${Math.abs(delta).toFixed(2)}m.`,
        });
      }
    }
  }

  // 3. Room dimensions, plot bounds & room-to-room overlaps
  const plotHalfW = project.plot.width * 0.5 + 0.05;
  const plotHalfL = project.plot.length * 0.5 + 0.05;

  for (let i = 0; i < project.rooms.length; i++) {
    const room = project.rooms[i];
    if (!floorMap.has(room.floorId)) {
      issues.push({
        severity: 'error',
        entityId: room.id,
        code: 'room-missing-floor',
        category: 'room',
        message: `Room "${room.name}" references missing floor "${room.floorId}".`,
      });
    }
    if (room.bounds.width <= 0.5 || room.bounds.depth <= 0.5) {
      issues.push({
        severity: 'warning',
        entityId: room.id,
        code: 'room-small-dimensions',
        category: 'room',
        message: `Room "${room.name}" has very small dimensions (${room.bounds.width}m × ${room.bounds.depth}m).`,
      });
    }
    if (
      room.bounds.x < -plotHalfW ||
      room.bounds.x + room.bounds.width > plotHalfW ||
      room.bounds.z < -plotHalfL ||
      room.bounds.z + room.bounds.depth > plotHalfL
    ) {
      issues.push({
        severity: 'error',
        entityId: room.id,
        code: 'room-outside-plot',
        category: 'room',
        message: `Room "${room.name}" extends outside plot boundaries (${project.plot.width}m × ${project.plot.length}m).`,
      });
    }

    for (let j = i + 1; j < project.rooms.length; j++) {
      const other = project.rooms[j];
      if (room.floorId !== other.floorId) continue;
      const ox =
        Math.min(room.bounds.x + room.bounds.width, other.bounds.x + other.bounds.width) -
        Math.max(room.bounds.x, other.bounds.x);
      const oz =
        Math.min(room.bounds.z + room.bounds.depth, other.bounds.z + other.bounds.depth) -
        Math.max(room.bounds.z, other.bounds.z);
      if (ox > 0.08 && oz > 0.08) {
        const area = ox * oz;
        issues.push({
          severity: area > 0.25 ? 'error' : 'warning',
          entityId: room.id,
          code: 'room-overlap',
          category: 'room',
          message: `Room "${room.name}" overlaps "${other.name}" by ${area.toFixed(2)} m².`,
        });
      }
    }
  }

  // 4. Walls & invalid wall intersections
  for (let i = 0; i < project.walls.length; i++) {
    const wall = project.walls[i];
    const len = wallLength(wall);
    if (len < 0.1) {
      issues.push({
        severity: 'error',
        entityId: wall.id,
        code: 'wall-too-short',
        category: 'wall',
        message: `Wall "${wall.name}" is too short (${len.toFixed(2)}m).`,
      });
    }
    if (wall.thickness <= 0 || wall.height <= 0) {
      issues.push({
        severity: 'error',
        entityId: wall.id,
        code: 'wall-non-positive-dimensions',
        category: 'wall',
        message: `Wall "${wall.name}" thickness and height must be positive.`,
      });
    }

    for (let j = i + 1; j < project.walls.length; j++) {
      const other = project.walls[j];
      if (wall.floorId !== other.floorId) continue;
      const res = segmentParameters(wall, other);
      if (res.kind === 'cross') {
        issues.push({
          severity: 'error',
          entityId: wall.id,
          code: 'wall-crossing-intersection',
          category: 'wall',
          message: `Wall "${wall.name}" intersects through interior of wall "${other.name}".`,
        });
      } else if (res.kind === 'colinear-overlap') {
        issues.push({
          severity: 'warning',
          entityId: wall.id,
          code: 'wall-colinear-overlap',
          category: 'wall',
          message: `Wall "${wall.name}" overlaps co-linearly with "${other.name}" (${res.overlapLen?.toFixed(2)}m).`,
        });
      }
    }
  }

  // 5. Openings, same-wall collisions, and doorway clearances
  const openingsByWall = new Map<string, OpeningConfig[]>();
  for (const opening of project.openings) {
    const wall = wallMap.get(opening.wallId);
    if (!wall) {
      issues.push({
        severity: 'error',
        entityId: opening.id,
        code: 'opening-missing-wall',
        category: 'opening',
        message: `Opening "${opening.name}" references missing wall "${opening.wallId}".`,
      });
      continue;
    }

    if (opening.width <= 0 || opening.height <= 0 || opening.sillHeight < 0) {
      issues.push({
        severity: 'error',
        entityId: opening.id,
        code: 'opening-invalid-dimensions',
        category: 'opening',
        message: `Opening "${opening.name}" has invalid dimensions (${opening.width}m × ${opening.height}m, sill ${opening.sillHeight}m).`,
      });
      continue;
    }

    const len = wallLength(wall);
    const halfW = opening.width / 2;
    if (opening.offset - halfW < -0.001 || opening.offset + halfW > len + 0.001) {
      issues.push({
        severity: 'error',
        entityId: opening.id,
        code: 'opening-outside-wall',
        category: 'opening',
        message: `Opening "${opening.name}" extends outside wall "${wall.name}" bounds.`,
      });
    }
    if (opening.sillHeight + opening.height > wall.height + 0.001) {
      issues.push({
        severity: 'error',
        entityId: opening.id,
        code: 'opening-exceeds-wall-height',
        category: 'opening',
        message: `Opening "${opening.name}" exceeds wall "${wall.name}" height.`,
      });
    }

    if (opening.kind === 'door') {
      if (opening.width < 0.72) {
        issues.push({
          severity: 'warning',
          entityId: opening.id,
          code: 'doorway-narrow-clearance',
          category: 'opening',
          message: `Doorway "${opening.name}" clear width (${opening.width.toFixed(2)}m) is below recommended 0.72m clearance.`,
        });
      }
      if (opening.height < 1.92) {
        issues.push({
          severity: 'warning',
          entityId: opening.id,
          code: 'doorway-low-headroom',
          category: 'opening',
          message: `Doorway "${opening.name}" height (${opening.height.toFixed(2)}m) is below 1.92m headroom.`,
        });
      }

      // Check collidable furniture directly blocking doorway swing / threshold
      if (len >= 0.1) {
        const ux = (wall.end[0] - wall.start[0]) / len;
        const uz = (wall.end[1] - wall.start[1]) / len;
        const cx = wall.start[0] + ux * opening.offset;
        const cz = wall.start[1] + uz * opening.offset;
        const doorClearRadius = Math.min(0.45, opening.width * 0.42);
        for (const item of project.furniture) {
          if (!item.collidable || item.floorId !== wall.floorId) continue;
          const { halfX, halfZ } = getFurnitureHalfExtents(item);
          if (
            Math.abs(item.position[0] - cx) < halfX + doorClearRadius &&
            Math.abs(item.position[2] - cz) < halfZ + doorClearRadius
          ) {
            issues.push({
              severity: 'warning',
              entityId: opening.id,
              code: 'doorway-furniture-obstruction',
              category: 'opening',
              message: `Furniture "${item.name}" intrudes on doorway clearance for "${opening.name}".`,
            });
          }
        }
      }
    }

    const list = openingsByWall.get(opening.wallId) ?? [];
    list.push(opening);
    openingsByWall.set(opening.wallId, list);
  }

  for (const [wallId, list] of openingsByWall.entries()) {
    const wall = wallMap.get(wallId);
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i];
        const b = list[j];
        const dist = Math.abs(a.offset - b.offset);
        if (dist < (a.width + b.width) * 0.5 - 0.02) {
          issues.push({
            severity: 'error',
            entityId: a.id,
            code: 'openings-overlap',
            category: 'opening',
            message: `Opening "${a.name}" overlaps "${b.name}" along wall "${wall?.name ?? wallId}".`,
          });
        }
      }
    }
  }

  // 6. Staircase alignment, ergonomics & stairwell cutout match
  for (const stair of project.stairs) {
    const fromFloor = floorMap.get(stair.fromFloorId);
    const toFloor = floorMap.get(stair.toFloorId);
    if (!fromFloor || !toFloor) {
      issues.push({
        severity: 'error',
        entityId: stair.id,
        code: 'stair-missing-floor',
        category: 'stair',
        message: `Stair "${stair.name}" references missing floor(s).`,
      });
      continue;
    }
    if (stair.totalRun <= 0.5 || stair.width <= 0.4 || stair.stepCount < 2) {
      issues.push({
        severity: 'error',
        entityId: stair.id,
        code: 'stair-invalid-dimensions',
        category: 'stair',
        message: `Stair "${stair.name}" has invalid geometry (run ${stair.totalRun}m, width ${stair.width}m, ${stair.stepCount} steps).`,
      });
      continue;
    }

    const expectedRise = toFloor.elevation - fromFloor.elevation;
    const riseDelta = Math.abs(expectedRise - stair.totalRise);
    if (riseDelta > 0.15) {
      issues.push({
        severity: 'error',
        entityId: stair.id,
        code: 'stair-rise-mismatch',
        category: 'stair',
        message: `Stair "${stair.name}" totalRise (${stair.totalRise.toFixed(2)}m) is misaligned with floor elevation delta (${expectedRise.toFixed(2)}m).`,
      });
    } else if (riseDelta > 0.05) {
      issues.push({
        severity: 'warning',
        entityId: stair.id,
        code: 'stair-rise-drift',
        category: 'stair',
        message: `Stair "${stair.name}" totalRise (${stair.totalRise}m) differs from floor elevation delta (${expectedRise.toFixed(2)}m).`,
      });
    }

    const riser = stair.totalRise / stair.stepCount;
    const tread = stair.totalRun / stair.stepCount;
    if (riser < 0.12 || riser > 0.24 || tread < 0.19) {
      issues.push({
        severity: 'warning',
        entityId: stair.id,
        code: 'stair-ergonomic-proportions',
        category: 'stair',
        message: `Stair "${stair.name}" proportions (riser ${riser.toFixed(2)}m, tread ${tread.toFixed(2)}m) fall outside comfortable step range.`,
      });
    }

    const dirLen = Math.hypot(stair.direction[0], stair.direction[1]) || 1;
    const ux = stair.direction[0] / dirLen;
    const uz = stair.direction[1] / dirLen;
    const topX = stair.start[0] + ux * (stair.totalRun * 0.75);
    const topZ = stair.start[1] + uz * (stair.totalRun * 0.75);
    const hasAlignedCutout = toFloor.cutouts.some(
      (c) =>
        topX >= c.x - 0.35 &&
        topX <= c.x + c.width + 0.35 &&
        topZ >= c.z - 0.35 &&
        topZ <= c.z + c.depth + 0.35
    );
    if (!hasAlignedCutout) {
      issues.push({
        severity: 'warning',
        entityId: stair.id,
        code: 'stair-missing-cutout',
        category: 'stair',
        message: `Stair "${stair.name}" top landing lacks an aligned stairwell cutout on "${toFloor.name}".`,
      });
    }
  }

  // 7. Furniture containment inside room boundaries
  for (const item of project.furniture) {
    if (!floorMap.has(item.floorId)) {
      issues.push({
        severity: 'error',
        entityId: item.id,
        code: 'furniture-missing-floor',
        category: 'furniture',
        message: `Furniture "${item.name}" references missing floor "${item.floorId}".`,
      });
      continue;
    }
    const { halfX, halfZ } = getFurnitureHalfExtents(item);
    const assignedRoom = roomMap.get(item.roomId);
    const candidateRooms =
      assignedRoom && assignedRoom.floorId === item.floorId
        ? [assignedRoom]
        : project.rooms.filter((r) => r.floorId === item.floorId);

    const insideAny = candidateRooms.some((room) =>
      isBoxInsideRoom(item.position[0], item.position[2], halfX, halfZ, room, 0.12)
    );
    if (!insideAny) {
      issues.push({
        severity: 'warning',
        entityId: item.id,
        code: 'furniture-outside-room',
        category: 'furniture',
        message: `Furniture "${item.name}" extends outside room boundaries.`,
      });
    }
  }

  return issues;
}
