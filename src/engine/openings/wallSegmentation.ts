import type { BoxMeshSpec, DoorAssemblySpec, WindowAssemblySpec } from '@/engine/geometry/types';
import type { OpeningConfig, WallConfig } from '@/engine/schema/types';

export interface WallSegmentationResult {
  wallBoxes: BoxMeshSpec[];
  doors: DoorAssemblySpec[];
  windows: WindowAssemblySpec[];
}

const EPS = 0.005;

export function segmentWallWithOpenings(
  wall: WallConfig,
  floorElevation: number,
  openings: OpeningConfig[]
): WallSegmentationResult {
  const dx = wall.end[0] - wall.start[0];
  const dz = wall.end[1] - wall.start[1];
  const length = Math.hypot(dx, dz);

  if (length < EPS) {
    return { wallBoxes: [], doors: [], windows: [] };
  }

  const ux = dx / length;
  const uz = dz / length;
  // Local +X rotated by rotationY maps to (cos(ry), -sin(ry)) = (ux, uz)
  const rotationY = Math.atan2(-uz, ux);

  const wallBoxes: BoxMeshSpec[] = [];
  const doors: DoorAssemblySpec[] = [];
  const windows: WindowAssemblySpec[] = [];

  const sorted = [...openings]
    .filter((o) => o.wallId === wall.id)
    .sort((a, b) => a.offset - b.offset);

  const emitWallSegment = (
    suffix: string,
    s0: number,
    s1: number,
    y0: number,
    y1: number
  ) => {
    const segLen = s1 - s0;
    const segHeight = y1 - y0;
    if (segLen < EPS || segHeight < EPS) return;
    const sMid = (s0 + s1) / 2;
    const yMid = floorElevation + (y0 + y1) / 2;
    wallBoxes.push({
      id: `${wall.id}__${suffix}`,
      entityId: wall.id,
      entityKind: 'wall',
      floorId: wall.floorId,
      center: [wall.start[0] + ux * sMid, yMid, wall.start[1] + uz * sMid],
      size: [segLen, segHeight, wall.thickness],
      rotationY,
      material: wall.material,
      collidable: true,
      castShadow: true,
      receiveShadow: true,
      role: 'wall',
    });
  };

  let cursor = 0;

  sorted.forEach((opening, idx) => {
    const segStart = Math.max(cursor, Math.min(length, opening.offset - opening.width / 2));
    const segEnd = Math.max(segStart, Math.min(length, opening.offset + opening.width / 2));

    // Solid full-height pier before this opening
    if (segStart - cursor > EPS) {
      emitWallSegment(`pier_${idx}`, cursor, segStart, 0, wall.height);
    }

    // Sill wall below opening (e.g. window sill)
    if (opening.sillHeight > EPS) {
      emitWallSegment(`sill_${idx}`, segStart, segEnd, 0, Math.min(wall.height, opening.sillHeight));
    }

    // Lintel beam above opening
    const openingTop = opening.sillHeight + opening.height;
    if (wall.height - openingTop > EPS) {
      emitWallSegment(`lintel_${idx}`, segStart, segEnd, openingTop, wall.height);
    }

    cursor = Math.max(cursor, segEnd);

    const cx = wall.start[0] + ux * opening.offset;
    const cz = wall.start[1] + uz * opening.offset;
    const frameDepth = wall.thickness + 0.03;

    if (opening.kind === 'door') {
      doors.push(
        buildDoorAssembly(opening, wall, floorElevation, cx, cz, ux, uz, rotationY, frameDepth)
      );
    } else if (opening.kind === 'window') {
      windows.push(
        buildWindowAssembly(opening, wall, floorElevation, cx, cz, ux, uz, rotationY, frameDepth)
      );
    }
  });

  // Trailing full-height pier
  if (length - cursor > EPS) {
    emitWallSegment('pier_end', cursor, length, 0, wall.height);
  }

  return { wallBoxes, doors, windows };
}

function buildDoorAssembly(
  opening: OpeningConfig,
  wall: WallConfig,
  floorElevation: number,
  cx: number,
  cz: number,
  ux: number,
  uz: number,
  rotationY: number,
  frameDepth: number
): DoorAssemblySpec {
  const frameThick = 0.055;
  const frameMaterial = opening.frameMaterial ?? 'wood-walnut';
  const leafMaterial = opening.leafMaterial ?? 'wood-oak';
  const hingeSide = opening.hingeSide ?? 'left';
  const openAngleDeg = opening.openAngleDeg ?? 86;

  const boxes: BoxMeshSpec[] = [];
  const baseY = floorElevation + opening.sillHeight;
  const innerWidth = Math.max(0.4, opening.width - frameThick * 2);
  const innerHeight = Math.max(0.8, opening.height - frameThick);

  // Left & right jambs
  const jambOffset = opening.width / 2 - frameThick / 2;
  boxes.push(
    {
      id: `${opening.id}__jamb_l`,
      entityId: opening.id,
      entityKind: 'opening',
      floorId: wall.floorId,
      center: [cx - ux * jambOffset, baseY + opening.height / 2, cz - uz * jambOffset],
      size: [frameThick, opening.height, frameDepth],
      rotationY,
      material: frameMaterial,
      collidable: true,
      castShadow: true,
      receiveShadow: true,
      role: 'door-frame',
    },
    {
      id: `${opening.id}__jamb_r`,
      entityId: opening.id,
      entityKind: 'opening',
      floorId: wall.floorId,
      center: [cx + ux * jambOffset, baseY + opening.height / 2, cz + uz * jambOffset],
      size: [frameThick, opening.height, frameDepth],
      rotationY,
      material: frameMaterial,
      collidable: true,
      castShadow: true,
      receiveShadow: true,
      role: 'door-frame',
    },
    // Top header frame
    {
      id: `${opening.id}__header`,
      entityId: opening.id,
      entityKind: 'opening',
      floorId: wall.floorId,
      center: [cx, baseY + opening.height - frameThick / 2, cz],
      size: [opening.width, frameThick, frameDepth],
      rotationY,
      material: frameMaterial,
      collidable: true,
      castShadow: true,
      receiveShadow: true,
      role: 'door-frame',
    }
  );

  // Door leaf rotated around hinge edge
  const hingeSign: -1 | 1 = hingeSide === 'left' ? -1 : 1;
  const hingeOffset = hingeSign * (innerWidth / 2);
  const hx = cx + ux * hingeOffset;
  const hz = cz + uz * hingeOffset;

  const swingRad = opening.isOpen ? ((openAngleDeg * Math.PI) / 180) * (hingeSide === 'left' ? 1 : -1) : 0;
  const leafRotationY = rotationY + swingRad;
  // Local direction from hinge toward center of leaf is (-hingeSign, 0) along leaf local +X
  const leafDirX = Math.cos(leafRotationY);
  const leafDirZ = -Math.sin(leafRotationY);
  const leafCenterOffset = -hingeSign * (innerWidth / 2);

  boxes.push({
    id: `${opening.id}__leaf`,
    entityId: opening.id,
    entityKind: 'opening',
    floorId: wall.floorId,
    center: [
      hx + leafDirX * leafCenterOffset,
      baseY + innerHeight / 2,
      hz + leafDirZ * leafCenterOffset,
    ],
    size: [innerWidth, innerHeight, 0.045],
    rotationY: leafRotationY,
    material: leafMaterial,
    // Door leaf blocks player when closed AND when open (at its rotated open position)
    collidable: true,
    castShadow: true,
    receiveShadow: true,
    role: 'door-leaf',
  });

  // Door handle visual detail (small brass bar on leaf)
  const handleOffsetFromHinge = -hingeSign * (innerWidth - 0.12);
  const normalX = -leafDirZ;
  const normalZ = leafDirX;
  boxes.push({
    id: `${opening.id}__handle`,
    entityId: opening.id,
    entityKind: 'opening',
    floorId: wall.floorId,
    center: [
      hx + leafDirX * handleOffsetFromHinge + normalX * 0.04,
      baseY + 1.02,
      hz + leafDirZ * handleOffsetFromHinge + normalZ * 0.04,
    ],
    size: [0.12, 0.03, 0.03],
    rotationY: leafRotationY,
    material: 'metal-brass',
    collidable: false,
    castShadow: false,
    receiveShadow: false,
    role: 'door-leaf',
  });

  return {
    id: opening.id,
    openingId: opening.id,
    floorId: wall.floorId,
    wallId: wall.id,
    baseCenter: [cx, baseY, cz],
    hingePivot: [hx, baseY, hz],
    wallAngleY: rotationY,
    width: opening.width,
    height: opening.height,
    innerWidth,
    innerHeight,
    hingeSign,
    wallThickness: wall.thickness,
    isOpen: opening.isOpen,
    openAngleDeg,
    hingeSide,
    frameMaterial,
    leafMaterial,
    boxes,
  };
}

function buildWindowAssembly(
  opening: OpeningConfig,
  wall: WallConfig,
  floorElevation: number,
  cx: number,
  cz: number,
  ux: number,
  uz: number,
  rotationY: number,
  frameDepth: number
): WindowAssemblySpec {
  const frameThick = 0.05;
  const frameMaterial = opening.frameMaterial ?? 'metal-charcoal';
  const baseY = floorElevation + opening.sillHeight;
  const boxes: BoxMeshSpec[] = [];

  const sideOffset = opening.width / 2 - frameThick / 2;
  const tbOffset = opening.height / 2 - frameThick / 2;
  const midY = baseY + opening.height / 2;

  // Top, bottom, left, right frame bars + center mullion
  boxes.push(
    {
      id: `${opening.id}__frame_bottom`,
      entityId: opening.id,
      entityKind: 'opening',
      floorId: wall.floorId,
      center: [cx, midY - tbOffset, cz],
      size: [opening.width, frameThick, frameDepth],
      rotationY,
      material: frameMaterial,
      collidable: true,
      castShadow: true,
      receiveShadow: true,
      role: 'window-frame',
    },
    {
      id: `${opening.id}__frame_top`,
      entityId: opening.id,
      entityKind: 'opening',
      floorId: wall.floorId,
      center: [cx, midY + tbOffset, cz],
      size: [opening.width, frameThick, frameDepth],
      rotationY,
      material: frameMaterial,
      collidable: true,
      castShadow: true,
      receiveShadow: true,
      role: 'window-frame',
    },
    {
      id: `${opening.id}__frame_left`,
      entityId: opening.id,
      entityKind: 'opening',
      floorId: wall.floorId,
      center: [cx - ux * sideOffset, midY, cz - uz * sideOffset],
      size: [frameThick, opening.height, frameDepth],
      rotationY,
      material: frameMaterial,
      collidable: true,
      castShadow: true,
      receiveShadow: true,
      role: 'window-frame',
    },
    {
      id: `${opening.id}__frame_right`,
      entityId: opening.id,
      entityKind: 'opening',
      floorId: wall.floorId,
      center: [cx + ux * sideOffset, midY, cz + uz * sideOffset],
      size: [frameThick, opening.height, frameDepth],
      rotationY,
      material: frameMaterial,
      collidable: true,
      castShadow: true,
      receiveShadow: true,
      role: 'window-frame',
    }
  );

  if (opening.width >= 1.2) {
    boxes.push({
      id: `${opening.id}__mullion`,
      entityId: opening.id,
      entityKind: 'opening',
      floorId: wall.floorId,
      center: [cx, midY, cz],
      size: [0.035, opening.height - frameThick * 2, frameDepth * 0.7],
      rotationY,
      material: frameMaterial,
      collidable: true,
      castShadow: true,
      receiveShadow: true,
      role: 'window-frame',
    });
  }

  // Glazing pane (sliding half open if isOpen)
  const glassWidth = opening.isOpen
    ? (opening.width - frameThick * 2) * 0.5
    : opening.width - frameThick * 2;
  const glassOffset = opening.isOpen ? -glassWidth * 0.5 : 0;
  boxes.push({
    id: `${opening.id}__glass`,
    entityId: opening.id,
    entityKind: 'opening',
    floorId: wall.floorId,
    center: [cx + ux * glassOffset, midY, cz + uz * glassOffset],
    size: [glassWidth, opening.height - frameThick * 2, 0.02],
    rotationY,
    material: 'glass-clear',
    collidable: true,
    castShadow: false,
    receiveShadow: false,
    role: 'window-glass',
  });

  return {
    id: opening.id,
    openingId: opening.id,
    floorId: wall.floorId,
    wallId: wall.id,
    center: [cx, midY, cz],
    wallAngleY: rotationY,
    width: opening.width,
    height: opening.height,
    innerWidth: opening.width - frameThick * 2,
    innerHeight: opening.height - frameThick * 2,
    wallThickness: wall.thickness,
    isOpen: opening.isOpen,
    frameMaterial,
    boxes,
  };
}
