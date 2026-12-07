import { getFurnitureAABB } from '@/engine/placement/furniturePlacement';
import type {
  FloorConfig,
  OpeningConfig,
  ProjectSchema,
  RoomConfig,
  StairConfig,
  Vec3,
} from '@/engine/schema/types';
import { wallLength } from '@/engine/schema/validate';

export type NavigationStatus =
  | 'idle'
  | 'destination-selected'
  | 'route-calculating'
  | 'navigating'
  | 'destination-reached'
  | 'route-unavailable'
  | 'navigation-cancelled';

export interface NavWaypoint {
  position: Vec3;
  floorId: string;
  kind:
    | 'walk'
    | 'door-threshold'
    | 'stair-approach'
    | 'stair-climb'
    | 'destination';
  openingId?: string;
}

export interface RoomMetadata {
  roomId: string;
  name: string;
  category: RoomConfig['category'];
  floorId: string;
  floorName: string;
  floorLevel: number;
  elevation: number;
  bounds: RoomConfig['bounds'];
  areaSqM: number;
  safeCenter: Vec3;
  connectedRoomIds: string[];
  connectedRoomNames: string[];
}

export interface NavEdge {
  id: string;
  from: string;
  to: string;
  kind: 'opening' | 'stair';
  openingId?: string;
  openingName?: string;
  isOpen: boolean;
  /** Waypoints from `from` -> `to`. Reverse when traversing `to` -> `from`. */
  forwardPoints: NavWaypoint[];
}

export interface NavGraph {
  edges: NavEdge[];
  adjacency: Map<string, NavEdge[]>;
}

export interface NavRouteResult {
  reachable: boolean;
  waypoints: NavWaypoint[];
  roomSequence: string[];
  blockingDoorIds: string[];
  blockingDoorNames: string[];
  reason?: string;
  estimatedDistance: number;
}

export interface NavigationCacheStats {
  graphHits: number;
  graphMisses: number;
  gridHits: number;
  gridMisses: number;
  graphEntries: number;
  gridEntries: number;
}

const GRID_STEP = 0.18;
const PLAYER_PAD = 0.3;
const MAX_GRAPH_CACHE = 16;
const MAX_GRID_CACHE = 48;

/**
 * Binary min-heap priority queue keyed by an external Float32Array score buffer,
 * with O(1) index lookup (`posInHeap`) supporting O(log N) push, pop, and decreaseKey.
 */
export class IndexedMinHeap {
  private readonly heap: Int32Array;
  private readonly posInHeap: Int32Array;
  private count = 0;

  constructor(
    capacity: number,
    private readonly priorities: Float32Array
  ) {
    this.heap = new Int32Array(capacity);
    this.posInHeap = new Int32Array(capacity).fill(-1);
  }

  get size(): number {
    return this.count;
  }

  isEmpty(): boolean {
    return this.count === 0;
  }

  contains(nodeIdx: number): boolean {
    return this.posInHeap[nodeIdx] !== -1;
  }

  pushOrUpdate(nodeIdx: number): void {
    const pos = this.posInHeap[nodeIdx];
    if (pos !== -1) {
      this.siftUp(pos);
      this.siftDown(this.posInHeap[nodeIdx]);
      return;
    }
    const idx = this.count++;
    this.heap[idx] = nodeIdx;
    this.posInHeap[nodeIdx] = idx;
    this.siftUp(idx);
  }

  pop(): number {
    const top = this.heap[0];
    this.posInHeap[top] = -1;
    const lastIdx = --this.count;
    if (lastIdx > 0) {
      const moved = this.heap[lastIdx];
      this.heap[0] = moved;
      this.posInHeap[moved] = 0;
      this.siftDown(0);
    }
    return top;
  }

  private siftUp(idx: number): void {
    let i = idx;
    const node = this.heap[i];
    const pVal = this.priorities[node];
    while (i > 0) {
      const parentIdx = (i - 1) >> 1;
      const parentNode = this.heap[parentIdx];
      if (pVal >= this.priorities[parentNode]) break;
      this.heap[i] = parentNode;
      this.posInHeap[parentNode] = i;
      i = parentIdx;
    }
    this.heap[i] = node;
    this.posInHeap[node] = i;
  }

  private siftDown(idx: number): void {
    let i = idx;
    const node = this.heap[i];
    const pVal = this.priorities[node];
    const half = this.count >> 1;
    while (i < half) {
      let childIdx = (i << 1) + 1;
      let childNode = this.heap[childIdx];
      let childVal = this.priorities[childNode];
      const rightIdx = childIdx + 1;
      if (rightIdx < this.count) {
        const rightNode = this.heap[rightIdx];
        const rightVal = this.priorities[rightNode];
        if (rightVal < childVal) {
          childIdx = rightIdx;
          childNode = rightNode;
          childVal = rightVal;
        }
      }
      if (pVal <= childVal) break;
      this.heap[i] = childNode;
      this.posInHeap[childNode] = i;
      i = childIdx;
    }
    this.heap[i] = node;
    this.posInHeap[node] = i;
  }
}

export interface FloorGrid {
  minX: number;
  minZ: number;
  cols: number;
  rows: number;
  blocked: Uint8Array;
  elevation: number;
  project: ProjectSchema;
  floorId: string;
}

const navGraphCache = new Map<string, NavGraph>();
const floorGridCache = new Map<string, FloorGrid>();
const cacheStats: NavigationCacheStats = {
  graphHits: 0,
  graphMisses: 0,
  gridHits: 0,
  gridMisses: 0,
  graphEntries: 0,
  gridEntries: 0,
};

export function clearNavigationCache(): void {
  navGraphCache.clear();
  floorGridCache.clear();
  cacheStats.graphHits = 0;
  cacheStats.graphMisses = 0;
  cacheStats.gridHits = 0;
  cacheStats.gridMisses = 0;
  cacheStats.graphEntries = 0;
  cacheStats.gridEntries = 0;
}

export function getNavigationCacheStats(): NavigationCacheStats {
  return {
    ...cacheStats,
    graphEntries: navGraphCache.size,
    gridEntries: floorGridCache.size,
  };
}

/**
 * Deterministic fingerprint of every spatial, opening-state, stair, and collidable obstacle
 * property affecting walkability or navigation topology. Non-geometric edits (lighting, paints,
 * metadata) preserve cache hits; any geometry or door-state change invalidates cleanly.
 */
export function computeGeometrySignature(project: ProjectSchema): string {
  const parts: string[] = [
    `${project.plot.width.toFixed(3)}x${project.plot.length.toFixed(3)}@${project.plot.groundElevation.toFixed(2)}`,
    'F:' +
      project.floors
        .map(
          (f) =>
            `${f.id}:${f.levelIndex}:${f.elevation.toFixed(3)}:[${f.slabs
              .map((s) => `${s.x.toFixed(2)},${s.z.toFixed(2)},${s.width.toFixed(2)},${s.depth.toFixed(2)}`)
              .join(';')}]:[${f.cutouts
              .map((c) => `${c.x.toFixed(2)},${c.z.toFixed(2)},${c.width.toFixed(2)},${c.depth.toFixed(2)}`)
              .join(';')}]`
        )
        .join('|'),
    'R:' +
      project.rooms
        .map(
          (r) =>
            `${r.id}:${r.floorId}:${r.category}:${r.bounds.x.toFixed(2)},${r.bounds.z.toFixed(2)},${r.bounds.width.toFixed(2)},${r.bounds.depth.toFixed(2)}`
        )
        .join('|'),
    'W:' +
      project.walls
        .map(
          (w) =>
            `${w.id}:${w.floorId}:${w.isExterior ? 1 : 0}:${w.start[0].toFixed(2)},${w.start[1].toFixed(2)}-${w.end[0].toFixed(2)},${w.end[1].toFixed(2)}:${w.thickness.toFixed(2)}`
        )
        .join('|'),
    'O:' +
      project.openings
        .map(
          (o) =>
            `${o.id}:${o.wallId}:${o.kind}:${o.offset.toFixed(2)}:${o.width.toFixed(2)}:${o.isOpen ? 1 : 0}`
        )
        .join('|'),
    'S:' +
      project.stairs
        .map(
          (s) =>
            `${s.id}:${s.fromFloorId}->${s.toFloorId}:${s.start[0].toFixed(2)},${s.start[1].toFixed(2)}:${s.direction[0].toFixed(2)},${s.direction[1].toFixed(2)}:${s.width.toFixed(2)}:${s.totalRun.toFixed(2)}:${s.totalRise.toFixed(2)}`
        )
        .join('|'),
    'M:' +
      project.furniture
        .filter((f) => f.collidable)
        .map(
          (f) =>
            `${f.id}:${f.floorId}:${f.position[0].toFixed(2)},${f.position[2].toFixed(2)}:${f.rotationY.toFixed(2)}:${f.dimensions[0].toFixed(2)},${f.dimensions[2].toFixed(2)}`
        )
        .join('|'),
    'E:' +
      project.exterior
        .filter((e) => e.kind === 'tree' && e.collidable)
        .map((e) => `${e.id}:${e.position[0].toFixed(2)},${e.position[2].toFixed(2)}`)
        .join('|'),
  ];
  return parts.join('||');
}

function setBoundedMap<K, V>(map: Map<K, V>, key: K, value: V, maxSize: number): void {
  if (map.has(key)) map.delete(key);
  map.set(key, value);
  if (map.size > maxSize) {
    const oldest = map.keys().next().value;
    if (oldest !== undefined) map.delete(oldest);
  }
}

function findRoomContainingXZ(
  rooms: RoomConfig[],
  floorId: string,
  x: number,
  z: number,
  tol = 0.12
): RoomConfig | undefined {
  return rooms.find(
    (r) =>
      r.floorId === floorId &&
      x >= r.bounds.x - tol &&
      x <= r.bounds.x + r.bounds.width + tol &&
      z >= r.bounds.z - tol &&
      z <= r.bounds.z + r.bounds.depth + tol
  );
}

function distanceToRoomBounds(room: RoomConfig, x: number, z: number): number {
  const dx = Math.max(room.bounds.x - x, 0, x - (room.bounds.x + room.bounds.width));
  const dz = Math.max(room.bounds.z - z, 0, z - (room.bounds.z + room.bounds.depth));
  return Math.hypot(dx, dz);
}

function resolveBestRoomForPoint(
  project: ProjectSchema,
  graph: NavGraph,
  floorId: string,
  x: number,
  z: number
): RoomConfig | undefined {
  // 1. Strict interior match first (avoids shared-boundary ambiguity)
  const strictMatches = project.rooms.filter(
    (r) =>
      r.floorId === floorId &&
      x >= r.bounds.x + 0.02 &&
      x <= r.bounds.x + r.bounds.width - 0.02 &&
      z >= r.bounds.z + 0.02 &&
      z <= r.bounds.z + r.bounds.depth - 0.02
  );
  if (strictMatches.length === 1) return strictMatches[0];
  if (strictMatches.length > 1) {
    return strictMatches.sort((a, b) => {
      const aConn = graph.adjacency.has(a.id) ? 0 : 1;
      const bConn = graph.adjacency.has(b.id) ? 0 : 1;
      if (aConn !== bConn) return aConn - bConn;
      const da = Math.hypot(
        a.bounds.x + a.bounds.width * 0.5 - x,
        a.bounds.z + a.bounds.depth * 0.5 - z
      );
      const db = Math.hypot(
        b.bounds.x + b.bounds.width * 0.5 - x,
        b.bounds.z + b.bounds.depth * 0.5 - z
      );
      return da - db;
    })[0];
  }

  // 2. Near-boundary match within 0.35m (pick connected room closest to player/center)
  const boundaryMatches = project.rooms.filter(
    (r) => r.floorId === floorId && distanceToRoomBounds(r, x, z) <= 0.35
  );
  if (boundaryMatches.length > 0) {
    return boundaryMatches.sort((a, b) => {
      const aConn = graph.adjacency.has(a.id) ? 0 : 1;
      const bConn = graph.adjacency.has(b.id) ? 0 : 1;
      if (aConn !== bConn) return aConn - bConn;
      const distA = distanceToRoomBounds(a, x, z);
      const distB = distanceToRoomBounds(b, x, z);
      if (Math.abs(distA - distB) > 0.02) return distA - distB;
      const ca = Math.hypot(
        a.bounds.x + a.bounds.width * 0.5 - x,
        a.bounds.z + a.bounds.depth * 0.5 - z
      );
      const cb = Math.hypot(
        b.bounds.x + b.bounds.width * 0.5 - x,
        b.bounds.z + b.bounds.depth * 0.5 - z
      );
      return ca - cb;
    })[0];
  }

  return undefined;
}

/**
 * Resolves the nearest connected navigation node when the player starts outside exact room
 * boundaries (e.g. upper landing perimeter, unlisted corridor gap, stairwell rim).
 * Never substitutes the lowest floor ID for a missing room node.
 */
function resolveNearestConnectedNode(
  project: ProjectSchema,
  graph: NavGraph,
  preferredFloorId: string | undefined,
  startPos: Vec3
): string | null {
  const connectedRooms = project.rooms.filter((r) => graph.adjacency.has(r.id));
  if (connectedRooms.length === 0) return null;

  const sameFloor = preferredFloorId
    ? connectedRooms.filter((r) => r.floorId === preferredFloorId)
    : [];
  const pool = sameFloor.length > 0 ? sameFloor : connectedRooms;

  const floorElevMap = new Map(project.floors.map((f) => [f.id, f.elevation]));

  const ranked = [...pool].sort((a, b) => {
    const elevA = floorElevMap.get(a.floorId) ?? 0;
    const elevB = floorElevMap.get(b.floorId) ?? 0;
    const dElevA = Math.abs(elevA - startPos[1]);
    const dElevB = Math.abs(elevB - startPos[1]);
    const distA = distanceToRoomBounds(a, startPos[0], startPos[2]) + dElevA * 2.0;
    const distB = distanceToRoomBounds(b, startPos[0], startPos[2]) + dElevB * 2.0;
    return distA - distB;
  });

  return ranked[0]?.id ?? null;
}

interface ActiveStairMatch {
  stair: StairConfig;
  fromFloor: FloorConfig;
  toFloor: FloorConfig;
  ux: number;
  uz: number;
  clampedS: number;
}

function detectStaircaseAtPosition(
  pos: Vec3,
  project: ProjectSchema
): ActiveStairMatch | null {
  const floorMap = new Map(project.floors.map((f) => [f.id, f]));
  for (const stair of project.stairs) {
    const fromFloor = floorMap.get(stair.fromFloorId);
    const toFloor = floorMap.get(stair.toFloorId);
    if (!fromFloor || !toFloor) continue;

    const dirLen = Math.hypot(stair.direction[0], stair.direction[1]) || 1;
    const ux = stair.direction[0] / dirLen;
    const uz = stair.direction[1] / dirLen;
    const dx = pos[0] - stair.start[0];
    const dz = pos[2] - stair.start[1];
    const s = dx * ux + dz * uz;
    const perp = Math.abs(-dx * uz + dz * ux);

    if (s < -0.35 || s > stair.totalRun + 0.35) continue;
    if (perp > stair.width * 0.5 + 0.45) continue;

    const minY = Math.min(fromFloor.elevation, toFloor.elevation);
    const maxY = Math.max(fromFloor.elevation, toFloor.elevation);
    const midStairBand = pos[1] > minY + 0.16 && pos[1] < maxY - 0.16;

    // Also treat standing directly over an upper-floor stairwell cutout while on upper elevation as on-stair
    const insideUpperCutout =
      pos[1] >= maxY - 0.5 &&
      toFloor.cutouts.some(
        (c) =>
          pos[0] >= c.x - 0.12 &&
          pos[0] <= c.x + c.width + 0.12 &&
          pos[2] >= c.z - 0.12 &&
          pos[2] <= c.z + c.depth + 0.12
      );

    if (midStairBand || insideUpperCutout) {
      return {
        stair,
        fromFloor,
        toFloor,
        ux,
        uz,
        clampedS: Math.max(0, Math.min(stair.totalRun, s)),
      };
    }
  }
  return null;
}

function resolveOpeningSides(
  op: OpeningConfig,
  project: ProjectSchema,
  floor: FloorConfig,
  groundFloorId: string
): {
  nodeA: string | null;
  nodeB: string | null;
  center: Vec3;
  ptA: Vec3;
  ptB: Vec3;
} | null {
  const wall = project.walls.find((w) => w.id === op.wallId);
  if (!wall) return null;
  const len = wallLength(wall);
  if (len < 0.1) return null;

  const dx = wall.end[0] - wall.start[0];
  const dz = wall.end[1] - wall.start[1];
  const ux = dx / len;
  const uz = dz / len;
  const nx = -uz;
  const nz = ux;

  const cx = wall.start[0] + ux * op.offset;
  const cz = wall.start[1] + uz * op.offset;
  const probeDist = wall.thickness * 0.5 + 0.55;

  const ax = cx + nx * probeDist;
  const az = cz + nz * probeDist;
  const bx = cx - nx * probeDist;
  const bz = cz - nz * probeDist;

  const roomA = findRoomContainingXZ(project.rooms, floor.id, ax, az, 0.08);
  const roomB = findRoomContainingXZ(project.rooms, floor.id, bx, bz, 0.08);

  const nodeA = roomA
    ? roomA.id
    : wall.floorId === groundFloorId && wall.isExterior
    ? 'exterior'
    : null;
  const nodeB = roomB
    ? roomB.id
    : wall.floorId === groundFloorId && wall.isExterior
    ? 'exterior'
    : null;

  return {
    nodeA,
    nodeB,
    center: [cx, floor.elevation, cz],
    ptA: [cx + nx * (wall.thickness * 0.5 + 0.95), floor.elevation, cz + nz * (wall.thickness * 0.5 + 0.95)],
    ptB: [cx - nx * (wall.thickness * 0.5 + 0.95), floor.elevation, cz - nz * (wall.thickness * 0.5 + 0.95)],
  };
}

export function buildNavigationGraph(project: ProjectSchema): NavGraph {
  const geomSig = computeGeometrySignature(project);
  const cached = navGraphCache.get(geomSig);
  if (cached) {
    cacheStats.graphHits += 1;
    return cached;
  }
  cacheStats.graphMisses += 1;

  const edges: NavEdge[] = [];
  const adjacency = new Map<string, NavEdge[]>();
  const floorMap = new Map(project.floors.map((f) => [f.id, f]));
  const sortedFloors = [...project.floors].sort((a, b) => a.levelIndex - b.levelIndex);
  const groundFloorId = sortedFloors[0]?.id ?? 'floor-ground';

  const addEdge = (edge: NavEdge) => {
    edges.push(edge);
    if (!adjacency.has(edge.from)) adjacency.set(edge.from, []);
    if (!adjacency.has(edge.to)) adjacency.set(edge.to, []);
    adjacency.get(edge.from)!.push(edge);
    adjacency.get(edge.to)!.push(edge);
  };

  // 1. Doorways & Archways
  for (const op of project.openings) {
    if (op.kind === 'window') continue;
    const wall = project.walls.find((w) => w.id === op.wallId);
    if (!wall) continue;
    const floor = floorMap.get(wall.floorId);
    if (!floor) continue;

    const resolved = resolveOpeningSides(op, project, floor, groundFloorId);
    if (!resolved || !resolved.nodeA || !resolved.nodeB) continue;
    if (resolved.nodeA === resolved.nodeB) continue;

    addEdge({
      id: `edge-${op.id}`,
      from: resolved.nodeA,
      to: resolved.nodeB,
      kind: 'opening',
      openingId: op.id,
      openingName: op.name,
      isOpen: op.kind === 'archway' ? true : op.isOpen,
      forwardPoints: [
        {
          position: resolved.ptA,
          floorId: floor.id,
          kind: 'door-threshold',
          openingId: op.id,
        },
        {
          position: resolved.center,
          floorId: floor.id,
          kind: 'door-threshold',
          openingId: op.id,
        },
        {
          position: resolved.ptB,
          floorId: floor.id,
          kind: 'door-threshold',
          openingId: op.id,
        },
      ],
    });
  }

  // 1b. Open-plan room adjacencies (shared boundary >= 1.0m with no wall separating them)
  const hasWallBetween = (
    floorId: string,
    x0: number,
    z0: number,
    x1: number,
    z1: number
  ) => {
    const midX = (x0 + x1) * 0.5;
    const midZ = (z0 + z1) * 0.5;
    return project.walls.some((w) => {
      if (w.floorId !== floorId) return false;
      const wMinX = Math.min(w.start[0], w.end[0]) - 0.15;
      const wMaxX = Math.max(w.start[0], w.end[0]) + 0.15;
      const wMinZ = Math.min(w.start[1], w.end[1]) - 0.15;
      const wMaxZ = Math.max(w.start[1], w.end[1]) + 0.15;
      return midX >= wMinX && midX <= wMaxX && midZ >= wMinZ && midZ <= wMaxZ;
    });
  };

  for (let i = 0; i < project.rooms.length; i++) {
    for (let j = i + 1; j < project.rooms.length; j++) {
      const a = project.rooms[i];
      const b = project.rooms[j];
      if (a.floorId !== b.floorId) continue;
      if (a.category === 'balcony' || b.category === 'balcony') continue;
      const fl = floorMap.get(a.floorId);
      if (!fl) continue;

      const aX0 = a.bounds.x;
      const aX1 = a.bounds.x + a.bounds.width;
      const aZ0 = a.bounds.z;
      const aZ1 = a.bounds.z + a.bounds.depth;
      const bX0 = b.bounds.x;
      const bX1 = b.bounds.x + b.bounds.width;
      const bZ0 = b.bounds.z;
      const bZ1 = b.bounds.z + b.bounds.depth;

      const zOverlap0 = Math.max(aZ0, bZ0);
      const zOverlap1 = Math.min(aZ1, bZ1);
      if (
        (Math.abs(aX1 - bX0) < 0.12 || Math.abs(bX1 - aX0) < 0.12) &&
        zOverlap1 - zOverlap0 >= 1.0
      ) {
        const edgeX = Math.abs(aX1 - bX0) < 0.12 ? (aX1 + bX0) * 0.5 : (bX1 + aX0) * 0.5;
        const midZ = (zOverlap0 + zOverlap1) * 0.5;
        if (!hasWallBetween(a.floorId, edgeX, zOverlap0 + 0.3, edgeX, zOverlap1 - 0.3)) {
          addEdge({
            id: `edge-openplan-${a.id}-${b.id}`,
            from: a.id,
            to: b.id,
            kind: 'opening',
            isOpen: true,
            forwardPoints: [
              { position: [edgeX - 0.4, fl.elevation, midZ], floorId: fl.id, kind: 'walk' },
              { position: [edgeX + 0.4, fl.elevation, midZ], floorId: fl.id, kind: 'walk' },
            ],
          });
        }
      }

      const xOverlap0 = Math.max(aX0, bX0);
      const xOverlap1 = Math.min(aX1, bX1);
      if (
        (Math.abs(aZ1 - bZ0) < 0.12 || Math.abs(bZ1 - aZ0) < 0.12) &&
        xOverlap1 - xOverlap0 >= 1.0
      ) {
        const edgeZ = Math.abs(aZ1 - bZ0) < 0.12 ? (aZ1 + bZ0) * 0.5 : (bZ1 + aZ0) * 0.5;
        const midX = (xOverlap0 + xOverlap1) * 0.5;
        if (!hasWallBetween(a.floorId, xOverlap0 + 0.3, edgeZ, xOverlap1 - 0.3, edgeZ)) {
          addEdge({
            id: `edge-openplan-${a.id}-${b.id}`,
            from: a.id,
            to: b.id,
            kind: 'opening',
            isOpen: true,
            forwardPoints: [
              { position: [midX, fl.elevation, edgeZ - 0.4], floorId: fl.id, kind: 'walk' },
              { position: [midX, fl.elevation, edgeZ + 0.4], floorId: fl.id, kind: 'walk' },
            ],
          });
        }
      }
    }
  }

  // 2. Staircases connecting floors
  for (const stair of project.stairs) {
    const fromFloor = floorMap.get(stair.fromFloorId);
    const toFloor = floorMap.get(stair.toFloorId);
    if (!fromFloor || !toFloor) continue;

    const dirLen = Math.hypot(stair.direction[0], stair.direction[1]) || 1;
    const ux = stair.direction[0] / dirLen;
    const uz = stair.direction[1] / dirLen;

    const approachX = stair.start[0] - ux * 0.72;
    const approachZ = stair.start[1] - uz * 0.72;
    const endX = stair.start[0] + ux * stair.totalRun;
    const endZ = stair.start[1] + uz * stair.totalRun;
    const topLandX = endX + ux * 0.85;
    const topLandZ = endZ + uz * 0.85;

    const fromRoom =
      findRoomContainingXZ(project.rooms, fromFloor.id, approachX, approachZ, 0.35) ??
      findRoomContainingXZ(project.rooms, fromFloor.id, stair.start[0], stair.start[1], 0.35);
    const toRoom =
      findRoomContainingXZ(project.rooms, toFloor.id, topLandX, topLandZ, 0.35) ??
      findRoomContainingXZ(project.rooms, toFloor.id, endX, endZ, 0.5);

    if (!fromRoom || !toRoom) continue;

    const midRise = fromFloor.elevation + stair.totalRise * 0.5;
    addEdge({
      id: `edge-${stair.id}`,
      from: fromRoom.id,
      to: toRoom.id,
      kind: 'stair',
      isOpen: true,
      forwardPoints: [
        {
          position: [approachX, fromFloor.elevation, approachZ],
          floorId: fromFloor.id,
          kind: 'stair-approach',
        },
        {
          position: [stair.start[0], fromFloor.elevation, stair.start[1]],
          floorId: fromFloor.id,
          kind: 'stair-climb',
        },
        {
          position: [
            stair.start[0] + ux * stair.totalRun * 0.5,
            midRise,
            stair.start[1] + uz * stair.totalRun * 0.5,
          ],
          floorId: fromFloor.id,
          kind: 'stair-climb',
        },
        {
          position: [endX, toFloor.elevation, endZ],
          floorId: toFloor.id,
          kind: 'stair-climb',
        },
        {
          position: [topLandX, toFloor.elevation, topLandZ],
          floorId: toFloor.id,
          kind: 'stair-approach',
        },
      ],
    });
  }

  const graph: NavGraph = { edges, adjacency };
  setBoundedMap(navGraphCache, geomSig, graph, MAX_GRAPH_CACHE);
  return graph;
}

export function buildFloorWalkableGrid(
  project: ProjectSchema,
  floorId: string,
  allowedOpeningIds: Set<string>,
  geomSig?: string
): FloorGrid {
  const sig = geomSig ?? computeGeometrySignature(project);
  const allowedKey = Array.from(allowedOpeningIds).sort().join(',');
  const cacheKey = `${sig}##${floorId}##${allowedKey}`;
  const cached = floorGridCache.get(cacheKey);
  if (cached) {
    cacheStats.gridHits += 1;
    return cached;
  }
  cacheStats.gridMisses += 1;

  const floor = project.floors.find((f) => f.id === floorId);
  const elev = floor?.elevation ?? 0;
  const isGround = floor?.levelIndex === 0;

  const minX = -project.plot.width / 2 - 0.5;
  const maxX = project.plot.width / 2 + 0.5;
  const minZ = -project.plot.length / 2 - 0.5;
  const maxZ = project.plot.length / 2 + 0.5;
  const cols = Math.ceil((maxX - minX) / GRID_STEP);
  const rows = Math.ceil((maxZ - minZ) / GRID_STEP);
  const blocked = new Uint8Array(cols * rows);

  const markRect = (
    rx0: number,
    rz0: number,
    rx1: number,
    rz1: number,
    val: 0 | 1
  ) => {
    const c0 = Math.max(0, Math.floor((rx0 - minX) / GRID_STEP));
    const c1 = Math.min(cols - 1, Math.floor((rx1 - minX) / GRID_STEP));
    const r0 = Math.max(0, Math.floor((rz0 - minZ) / GRID_STEP));
    const r1 = Math.min(rows - 1, Math.floor((rz1 - minZ) / GRID_STEP));
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        blocked[r * cols + c] = val;
      }
    }
  };

  // On upper floors, start blocked everywhere except solid slab regions (avoiding artificial seams between abutting slabs)
  if (!isGround && floor) {
    blocked.fill(1);
    for (const slab of floor.slabs) {
      markRect(
        slab.x + 0.05,
        slab.z + 0.05,
        slab.x + slab.width - 0.05,
        slab.z + slab.depth - 0.05,
        0
      );
    }
    for (const cut of floor.cutouts) {
      markRect(
        cut.x - PLAYER_PAD,
        cut.z - PLAYER_PAD,
        cut.x + cut.width + PLAYER_PAD,
        cut.z + cut.depth + PLAYER_PAD,
        1
      );
    }
  } else {
    // Ground floor: mark plot boundary perimeter outside
    markRect(minX, minZ, maxX, -project.plot.length / 2 + 0.35, 1);
    markRect(minX, minZ, -project.plot.width / 2 + 0.35, maxZ, 1);
    markRect(project.plot.width / 2 - 0.35, minZ, maxX, maxZ, 1);

    // Block exterior trees
    for (const ext of project.exterior) {
      if (ext.kind === 'tree' && ext.collidable) {
        markRect(
          ext.position[0] - 0.55,
          ext.position[2] - 0.55,
          ext.position[0] + 0.55,
          ext.position[2] + 0.55,
          1
        );
      }
    }
  }

  // Block collidable furniture padded by player radius
  for (const item of project.furniture) {
    if (!item.collidable || item.floorId !== floorId) continue;
    const box = getFurnitureAABB(item);
    markRect(
      box.minX - PLAYER_PAD,
      box.minZ - PLAYER_PAD,
      box.maxX + PLAYER_PAD,
      box.maxZ + PLAYER_PAD,
      1
    );
  }

  // Block staircase side footprints on their bottom floor (leaving entrance approach open)
  for (const stair of project.stairs) {
    if (stair.fromFloorId !== floorId) continue;
    const dirLen = Math.hypot(stair.direction[0], stair.direction[1]) || 1;
    const ux = stair.direction[0] / dirLen;
    const uz = stair.direction[1] / dirLen;
    const nx = -uz;
    const nz = ux;
    const halfW = stair.width * 0.5 + PLAYER_PAD;
    const steps = Math.ceil(stair.totalRun / 0.25);
    for (let i = 1; i <= steps; i++) {
      const s = (i / steps) * stair.totalRun;
      const sx = stair.start[0] + ux * s;
      const sz = stair.start[1] + uz * s;
      for (let w = -halfW; w <= halfW; w += 0.2) {
        const px = sx + nx * w;
        const pz = sz + nz * w;
        markRect(px - 0.14, pz - 0.14, px + 0.14, pz + 0.14, 1);
      }
    }
  }

  // Block walls on this floor
  for (const wall of project.walls) {
    if (wall.floorId !== floorId) continue;
    const len = wallLength(wall);
    if (len < 0.05) continue;
    const dx = wall.end[0] - wall.start[0];
    const dz = wall.end[1] - wall.start[1];
    const ux = dx / len;
    const uz = dz / len;
    const pad = wall.thickness * 0.5 + PLAYER_PAD;
    const steps = Math.ceil(len / (GRID_STEP * 0.5));
    for (let i = 0; i <= steps; i++) {
      const s = (i / steps) * len;
      const wx = wall.start[0] + ux * s;
      const wz = wall.start[1] + uz * s;
      markRect(wx - pad, wz - pad, wx + pad, wz + pad, 1);
    }
  }

  // Carve clear doorway/archway corridors for open or auto-openable openings
  for (const op of project.openings) {
    if (op.kind === 'window') continue;
    const wall = project.walls.find((w) => w.id === op.wallId);
    if (!wall || wall.floorId !== floorId) continue;
    if (op.kind === 'door' && !op.isOpen && !allowedOpeningIds.has(op.id)) {
      continue;
    }
    const len = wallLength(wall);
    if (len < 0.05) continue;
    const dx = wall.end[0] - wall.start[0];
    const dz = wall.end[1] - wall.start[1];
    const ux = dx / len;
    const uz = dz / len;
    const nx = -uz;
    const nz = ux;
    const cx = wall.start[0] + ux * op.offset;
    const cz = wall.start[1] + uz * op.offset;

    const halfPassage = Math.max(0.22, op.width * 0.5 - 0.14);
    for (let t = -0.85; t <= 0.85; t += 0.15) {
      for (let w = -halfPassage; w <= halfPassage; w += 0.12) {
        const px = cx + nx * t + ux * w;
        const pz = cz + nz * t + uz * w;
        markRect(px - 0.08, pz - 0.08, px + 0.08, pz + 0.08, 0);
      }
    }
  }

  const grid: FloorGrid = {
    minX,
    minZ,
    cols,
    rows,
    blocked,
    elevation: elev,
    project,
    floorId,
  };
  setBoundedMap(floorGridCache, cacheKey, grid, MAX_GRID_CACHE);
  return grid;
}

function segmentsIntersect2D(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  cx: number,
  cz: number,
  dx: number,
  dz: number
): boolean {
  const ccw = (p1x: number, p1z: number, p2x: number, p2z: number, p3x: number, p3z: number) =>
    (p3z - p1z) * (p2x - p1x) > (p2z - p1z) * (p3x - p1x);
  return (
    ccw(ax, az, cx, cz, dx, dz) !== ccw(bx, bz, cx, cz, dx, dz) &&
    ccw(ax, az, bx, bz, cx, cz) !== ccw(ax, az, bx, bz, dx, dz)
  );
}

const SORTED_NEAREST_OFFSETS: Array<[number, number]> = (() => {
  const list: Array<[number, number, number]> = [];
  for (let dr = -5; dr <= 5; dr++) {
    for (let dc = -5; dc <= 5; dc++) {
      if (dc === 0 && dr === 0) continue;
      list.push([dc, dr, dc * dc + dr * dr]);
    }
  }
  list.sort((a, b) => a[2] - b[2]);
  return list.map(([dc, dr]) => [dc, dr]);
})();

function gridWalkableAStar(
  grid: FloorGrid,
  startXZ: [number, number],
  goalXZ: [number, number]
): [number, number][] | null {
  const toCell = (x: number, z: number): [number, number] => [
    Math.max(0, Math.min(grid.cols - 1, Math.round((x - grid.minX) / GRID_STEP))),
    Math.max(0, Math.min(grid.rows - 1, Math.round((z - grid.minZ) / GRID_STEP))),
  ];
  const toWorld = (c: number, r: number): [number, number] => [
    grid.minX + c * GRID_STEP,
    grid.minZ + r * GRID_STEP,
  ];
  const isBlocked = (c: number, r: number) =>
    c < 0 ||
    r < 0 ||
    c >= grid.cols ||
    r >= grid.rows ||
    grid.blocked[r * grid.cols + c] === 1;

  // Pick strictly nearest unblocked cell without hopping through solid walls
  const findNearestFree = (
    c0: number,
    r0: number,
    origXZ: [number, number]
  ): [number, number] | null => {
    if (!isBlocked(c0, r0)) return [c0, r0];
    const floorWalls = grid.project.walls.filter((w) => w.floorId === grid.floorId);
    for (const [dc, dr] of SORTED_NEAREST_OFFSETS) {
      const nc = c0 + dc;
      const nr = r0 + dr;
      if (isBlocked(nc, nr)) continue;
      const [wx, wz] = toWorld(nc, nr);
      const crossesWall = floorWalls.some((w) =>
        segmentsIntersect2D(
          origXZ[0],
          origXZ[1],
          wx,
          wz,
          w.start[0],
          w.start[1],
          w.end[0],
          w.end[1]
        )
      );
      if (!crossesWall) return [nc, nr];
    }
    // Second pass fallback without wall filter only within tight 2-cell tolerance
    for (let i = 0; i < Math.min(24, SORTED_NEAREST_OFFSETS.length); i++) {
      const [dc, dr] = SORTED_NEAREST_OFFSETS[i];
      if (!isBlocked(c0 + dc, r0 + dr)) return [c0 + dc, r0 + dr];
    }
    return null;
  };

  const rawStart = toCell(startXZ[0], startXZ[1]);
  const rawGoal = toCell(goalXZ[0], goalXZ[1]);
  const start = findNearestFree(rawStart[0], rawStart[1], startXZ);
  const goal = findNearestFree(rawGoal[0], rawGoal[1], goalXZ);
  if (!start || !goal) return null;

  const total = grid.cols * grid.rows;
  const gScore = new Float32Array(total).fill(Infinity);
  const fScore = new Float32Array(total).fill(Infinity);
  const cameFrom = new Int32Array(total).fill(-1);
  const closed = new Uint8Array(total);
  const heap = new IndexedMinHeap(total, fScore);

  const startIdx = start[1] * grid.cols + start[0];
  const goalIdx = goal[1] * grid.cols + goal[0];
  gScore[startIdx] = 0;
  fScore[startIdx] = Math.hypot(goal[0] - start[0], goal[1] - start[1]);
  heap.pushOrUpdate(startIdx);

  const dirs: ReadonlyArray<readonly [number, number, number]> = [
    [1, 0, 1],
    [-1, 0, 1],
    [0, 1, 1],
    [0, -1, 1],
    [1, 1, 1.41421356],
    [1, -1, 1.41421356],
    [-1, 1, 1.41421356],
    [-1, -1, 1.41421356],
  ];

  while (!heap.isEmpty()) {
    const cur = heap.pop();
    if (cur === goalIdx) {
      const cells: [number, number][] = [];
      let trace = cur;
      while (trace !== -1) {
        const c = trace % grid.cols;
        const r = Math.floor(trace / grid.cols);
        cells.push(toWorld(c, r));
        trace = cameFrom[trace];
      }
      cells.reverse();
      cells[0] = toWorld(start[0], start[1]);
      if (cells.length > 1) {
        cells[cells.length - 1] = toWorld(goal[0], goal[1]);
      }
      return smoothPolyline(grid, cells);
    }

    closed[cur] = 1;
    const cc = cur % grid.cols;
    const cr = Math.floor(cur / grid.cols);

    for (let i = 0; i < dirs.length; i++) {
      const dc = dirs[i][0];
      const dr = dirs[i][1];
      const cost = dirs[i][2];
      const nc = cc + dc;
      const nr = cr + dr;
      if (isBlocked(nc, nr)) continue;
      if (dc !== 0 && dr !== 0) {
        if (isBlocked(cc + dc, cr) || isBlocked(cc, cr + dr)) continue;
      }
      const nIdx = nr * grid.cols + nc;
      if (closed[nIdx]) continue;

      const tentativeG = gScore[cur] + cost;
      if (tentativeG < gScore[nIdx]) {
        cameFrom[nIdx] = cur;
        gScore[nIdx] = tentativeG;
        fScore[nIdx] = tentativeG + Math.hypot(goal[0] - nc, goal[1] - nr);
        heap.pushOrUpdate(nIdx);
      }
    }
  }

  return null;
}

function lineClear(
  grid: FloorGrid,
  a: [number, number],
  b: [number, number]
): boolean {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const dist = Math.hypot(dx, dz);
  if (dist < 1e-4) return true;
  const nx = -dz / dist;
  const nz = dx / dist;
  const steps = Math.max(2, Math.ceil(dist / (GRID_STEP * 0.5)));

  const cellBlocked = (px: number, pz: number) => {
    const c = Math.round((px - grid.minX) / GRID_STEP);
    const r = Math.round((pz - grid.minZ) / GRID_STEP);
    return (
      c < 0 ||
      r < 0 ||
      c >= grid.cols ||
      r >= grid.rows ||
      grid.blocked[r * grid.cols + c] === 1
    );
  };

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = a[0] + dx * t;
    const z = a[1] + dz * t;
    if (cellBlocked(x, z)) return false;
    // Keep corner clearance for interior spans so smoothed paths don't graze island/jamb corners
    if (t > 0.08 && t < 0.92) {
      if (cellBlocked(x + nx * 0.12, z + nz * 0.12)) return false;
      if (cellBlocked(x - nx * 0.12, z - nz * 0.12)) return false;
    }
  }
  return true;
}

function smoothPolyline(
  grid: FloorGrid,
  pts: [number, number][]
): [number, number][] {
  if (pts.length <= 2) return pts;
  const out: [number, number][] = [pts[0]];
  let anchor = 0;
  while (anchor < pts.length - 1) {
    let furthest = anchor + 1;
    for (let j = pts.length - 1; j > anchor + 1; j--) {
      if (lineClear(grid, pts[anchor], pts[j])) {
        furthest = j;
        break;
      }
    }
    out.push(pts[furthest]);
    anchor = furthest;
  }
  return out;
}

const EMPTY_OPENING_SET = new Set<string>();

export function findSafeRoomCenter(
  room: RoomConfig,
  project: ProjectSchema
): Vec3 {
  const floor = project.floors.find((f) => f.id === room.floorId);
  const elev = floor?.elevation ?? 0;
  const cx = room.bounds.x + room.bounds.width * 0.5;
  const cz = room.bounds.z + room.bounds.depth * 0.5;

  const grid = buildFloorWalkableGrid(project, room.floorId, EMPTY_OPENING_SET);
  let bestDist = Infinity;
  let bestPos: Vec3 = [cx, elev, cz];

  const insetX = Math.min(0.35, room.bounds.width * 0.25);
  const insetZ = Math.min(0.35, room.bounds.depth * 0.25);

  const minC = Math.max(0, Math.ceil((room.bounds.x + insetX - grid.minX) / GRID_STEP));
  const maxC = Math.min(
    grid.cols - 1,
    Math.floor((room.bounds.x + room.bounds.width - insetX - grid.minX) / GRID_STEP)
  );
  const minR = Math.max(0, Math.ceil((room.bounds.z + insetZ - grid.minZ) / GRID_STEP));
  const maxR = Math.min(
    grid.rows - 1,
    Math.floor((room.bounds.z + room.bounds.depth - insetZ - grid.minZ) / GRID_STEP)
  );

  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) {
      if (grid.blocked[r * grid.cols + c] === 1) continue;
      const wx = grid.minX + c * GRID_STEP;
      const wz = grid.minZ + r * GRID_STEP;
      const d = Math.hypot(wx - cx, wz - cz);
      if (d < bestDist) {
        bestDist = d;
        bestPos = [Number(wx.toFixed(2)), elev, Number(wz.toFixed(2))];
      }
    }
  }

  return bestPos;
}

export function analyzeProjectRooms(project: ProjectSchema): RoomMetadata[] {
  const graph = buildNavigationGraph(project);
  const floorMap = new Map(project.floors.map((f) => [f.id, f]));
  const roomMap = new Map(project.rooms.map((r) => [r.id, r]));

  return project.rooms.map((room) => {
    const floor = floorMap.get(room.floorId);
    const edges = graph.adjacency.get(room.id) ?? [];
    const connectedIds = new Set<string>();
    for (const e of edges) {
      const other = e.from === room.id ? e.to : e.from;
      if (other !== 'exterior') connectedIds.add(other);
    }
    const connectedRoomIds = Array.from(connectedIds);
    const connectedRoomNames = connectedRoomIds
      .map((id) => roomMap.get(id)?.name ?? id)
      .sort();

    return {
      roomId: room.id,
      name: room.name,
      category: room.category,
      floorId: room.floorId,
      floorName: floor?.name ?? 'Floor',
      floorLevel: floor?.levelIndex ?? 0,
      elevation: floor?.elevation ?? 0,
      bounds: room.bounds,
      areaSqM: room.bounds.width * room.bounds.depth,
      safeCenter: findSafeRoomCenter(room, project),
      connectedRoomIds,
      connectedRoomNames,
    };
  });
}

function graphDijkstraRoute(
  project: ProjectSchema,
  graph: NavGraph,
  startNode: string,
  targetNode: string,
  allowClosedDoors: boolean
): { edges: NavEdge[]; nodes: string[] } | null {
  if (startNode === targetNode) {
    return { edges: [], nodes: [startNode] };
  }
  const roomCatMap = new Map(project.rooms.map((r) => [r.id, r.category]));
  const dist = new Map<string, number>([[startNode, 0]]);
  const parentEdge = new Map<string, { prev: string; edge: NavEdge }>();
  const visited = new Set<string>();
  const queue: string[] = [startNode];

  while (queue.length > 0) {
    let bestIdx = 0;
    let bestDist = dist.get(queue[0]) ?? Infinity;
    for (let i = 1; i < queue.length; i++) {
      const d = dist.get(queue[i]) ?? Infinity;
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    const cur = queue[bestIdx];
    queue.splice(bestIdx, 1);
    if (visited.has(cur)) continue;
    visited.add(cur);

    if (cur === targetNode) {
      const edges: NavEdge[] = [];
      const nodes: string[] = [targetNode];
      let trace = targetNode;
      while (trace !== startNode) {
        const link = parentEdge.get(trace)!;
        edges.push(link.edge);
        nodes.push(link.prev);
        trace = link.prev;
      }
      edges.reverse();
      nodes.reverse();
      return { edges, nodes };
    }

    const neighbors = graph.adjacency.get(cur) ?? [];
    for (const edge of neighbors) {
      if (!allowClosedDoors && !edge.isOpen) continue;
      const next = edge.from === cur ? edge.to : edge.from;
      if (visited.has(next)) continue;

      // Prefer corridors, living/kitchen/open-plan & stairs over transiting through private bathrooms/bedrooms
      const nextCat = roomCatMap.get(next);
      let stepCost = edge.isOpen ? 1 : 2.5;
      if (next !== targetNode && nextCat === 'bathroom') stepCost += 40;
      else if (next !== targetNode && nextCat === 'bedroom') stepCost += 15;

      const cand = bestDist + stepCost;
      if (cand < (dist.get(next) ?? Infinity)) {
        dist.set(next, cand);
        parentEdge.set(next, { prev: cur, edge });
        queue.push(next);
      }
    }
  }
  return null;
}

function measureWaypointDistance(waypoints: NavWaypoint[]): number {
  let dist = 0;
  for (let i = 1; i < waypoints.length; i++) {
    const a = waypoints[i - 1].position;
    const b = waypoints[i].position;
    dist += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  }
  return Number(dist.toFixed(1));
}

function solveWalkableFromNode(
  project: ProjectSchema,
  graph: NavGraph,
  geomSig: string,
  startPos: Vec3,
  startFloorId: string,
  startNode: string,
  targetRoom: RoomConfig,
  options: { autoOpenDoors: boolean }
): NavRouteResult {
  const openRoute = graphDijkstraRoute(project, graph, startNode, targetRoom.id, false);
  const chosenRoute = options.autoOpenDoors
    ? openRoute ?? graphDijkstraRoute(project, graph, startNode, targetRoom.id, true)
    : openRoute;

  if (!chosenRoute) {
    if (!options.autoOpenDoors) {
      const potentialRoute = graphDijkstraRoute(project, graph, startNode, targetRoom.id, true);
      if (potentialRoute) {
        const closedEdges = potentialRoute.edges.filter((e) => !e.isOpen);
        return {
          reachable: false,
          waypoints: [],
          roomSequence: potentialRoute.nodes,
          blockingDoorIds: closedEdges
            .map((e) => e.openingId)
            .filter((x): x is string => Boolean(x)),
          blockingDoorNames: closedEdges.map((e) => e.openingName ?? 'Closed Door'),
          reason: `Route blocked by closed door: ${closedEdges
            .map((e) => e.openingName ?? 'Door')
            .join(', ')}`,
          estimatedDistance: 0,
        };
      }
    }
    return {
      reachable: false,
      waypoints: [],
      roomSequence: [],
      blockingDoorIds: [],
      blockingDoorNames: [],
      reason: 'No accessible doorway or staircase connects to this room.',
      estimatedDistance: 0,
    };
  }

  const allowedOpenings = new Set<string>(
    chosenRoute.edges
      .map((e) => e.openingId)
      .filter((id): id is string => Boolean(id))
  );

  const gridCache = new Map<string, FloorGrid>();
  const getGrid = (floorId: string) => {
    let g = gridCache.get(floorId);
    if (!g) {
      g = buildFloorWalkableGrid(project, floorId, allowedOpenings, geomSig);
      gridCache.set(floorId, g);
    }
    return g;
  };

  const targetCenter = findSafeRoomCenter(targetRoom, project);
  const waypoints: NavWaypoint[] = [];
  let cursorPos: Vec3 = [...startPos];
  let cursorFloorId = startFloorId;

  const appendWalkLeg = (from: Vec3, to: Vec3, floorId: string) => {
    const grid = getGrid(floorId);
    const poly = gridWalkableAStar(grid, [from[0], from[2]], [to[0], to[2]]);
    if (!poly) return false;
    for (let i = 1; i < poly.length; i++) {
      waypoints.push({
        position: [poly[i][0], grid.elevation, poly[i][1]],
        floorId,
        kind: 'walk',
      });
    }
    return true;
  };

  for (let i = 0; i < chosenRoute.edges.length; i++) {
    const edge = chosenRoute.edges[i];
    const fromNode = chosenRoute.nodes[i];
    const forward = edge.from === fromNode;
    const edgeWaypoints = forward
      ? edge.forwardPoints
      : [...edge.forwardPoints].reverse();

    const entryWp = edgeWaypoints[0];
    const legFloorId = entryWp.floorId || cursorFloorId;
    const legOk = appendWalkLeg(cursorPos, entryWp.position, legFloorId);
    if (!legOk) {
      return {
        reachable: false,
        waypoints: [],
        roomSequence: chosenRoute.nodes,
        blockingDoorIds: [],
        blockingDoorNames: [],
        reason: `Path inside ${fromNode === 'exterior' ? 'grounds' : 'room'} is blocked by furniture or walls.`,
        estimatedDistance: 0,
      };
    }

    for (const wp of edgeWaypoints) {
      waypoints.push(wp);
    }
    const exitWp = edgeWaypoints[edgeWaypoints.length - 1];
    cursorPos = [...exitWp.position];
    cursorFloorId = exitWp.floorId;
  }

  const finalOk = appendWalkLeg(cursorPos, targetCenter, targetRoom.floorId);
  if (!finalOk) {
    return {
      reachable: false,
      waypoints: [],
      roomSequence: chosenRoute.nodes,
      blockingDoorIds: [],
      blockingDoorNames: [],
      reason: `Cannot reach interior of "${targetRoom.name}" — blocked by furniture or missing access.`,
      estimatedDistance: 0,
    };
  }

  waypoints.push({
    position: targetCenter,
    floorId: targetRoom.floorId,
    kind: 'destination',
  });

  return {
    reachable: true,
    waypoints,
    roomSequence: chosenRoute.nodes,
    blockingDoorIds: [],
    blockingDoorNames: [],
    estimatedDistance: measureWaypointDistance(waypoints),
  };
}

export function findNavigationRoute(
  startPos: Vec3,
  targetRoomId: string,
  project: ProjectSchema,
  options: { autoOpenDoors: boolean }
): NavRouteResult {
  const targetRoom = project.rooms.find((r) => r.id === targetRoomId);
  if (!targetRoom) {
    return {
      reachable: false,
      waypoints: [],
      roomSequence: [],
      blockingDoorIds: [],
      blockingDoorNames: [],
      reason: 'Selected room does not exist.',
      estimatedDistance: 0,
    };
  }

  const geomSig = computeGeometrySignature(project);
  const graph = buildNavigationGraph(project);
  const sortedFloors = [...project.floors].sort((a, b) => a.elevation - b.elevation);
  const groundFloor = sortedFloors[0];

  // 1. Check if player is currently on a staircase (mid-climb or inside upper stairwell opening)
  const activeStair = detectStaircaseAtPosition(startPos, project);
  if (activeStair) {
    const stairEdge = graph.edges.find((e) => e.id === `edge-${activeStair.stair.id}`);
    if (stairEdge) {
      const fromRoomId = stairEdge.from;
      const toRoomId = stairEdge.to;
      const { stair, fromFloor, toFloor, ux, uz, clampedS } = activeStair;

      const buildStairExit = (exitUp: boolean): NavWaypoint[] => {
        const endX = stair.start[0] + ux * stair.totalRun;
        const endZ = stair.start[1] + uz * stair.totalRun;
        const midX = stair.start[0] + ux * (stair.totalRun * 0.5);
        const midZ = stair.start[1] + uz * (stair.totalRun * 0.5);
        const midY = fromFloor.elevation + stair.totalRise * 0.5;
        const curX = stair.start[0] + ux * clampedS;
        const curZ = stair.start[1] + uz * clampedS;

        if (exitUp) {
          const wps: NavWaypoint[] = [
            { position: [curX, startPos[1], curZ], floorId: toFloor.id, kind: 'stair-climb' },
          ];
          if (clampedS < stair.totalRun * 0.48) {
            wps.push({ position: [midX, midY, midZ], floorId: fromFloor.id, kind: 'stair-climb' });
          }
          wps.push(
            { position: [endX, toFloor.elevation, endZ], floorId: toFloor.id, kind: 'stair-climb' },
            {
              position: [endX + ux * 0.85, toFloor.elevation, endZ + uz * 0.85],
              floorId: toFloor.id,
              kind: 'stair-approach',
            }
          );
          return wps;
        }
        const wps: NavWaypoint[] = [
          { position: [curX, startPos[1], curZ], floorId: fromFloor.id, kind: 'stair-climb' },
        ];
        if (clampedS > stair.totalRun * 0.52) {
          wps.push({ position: [midX, midY, midZ], floorId: fromFloor.id, kind: 'stair-climb' });
        }
        wps.push(
          { position: [stair.start[0], fromFloor.elevation, stair.start[1]], floorId: fromFloor.id, kind: 'stair-climb' },
          {
            position: [stair.start[0] - ux * 0.72, fromFloor.elevation, stair.start[1] - uz * 0.72],
            floorId: fromFloor.id,
            kind: 'stair-approach',
          }
        );
        return wps;
      };

      const upExit = buildStairExit(true);
      const downExit = buildStairExit(false);

      const upRoute = solveWalkableFromNode(
        project,
        graph,
        geomSig,
        upExit[upExit.length - 1].position,
        toFloor.id,
        toRoomId,
        targetRoom,
        options
      );
      const downRoute = solveWalkableFromNode(
        project,
        graph,
        geomSig,
        downExit[downExit.length - 1].position,
        fromFloor.id,
        fromRoomId,
        targetRoom,
        options
      );

      const upTotal = upRoute.reachable
        ? measureWaypointDistance(upExit) + upRoute.estimatedDistance
        : Infinity;
      const downTotal = downRoute.reachable
        ? measureWaypointDistance(downExit) + downRoute.estimatedDistance
        : Infinity;

      if (upTotal < Infinity || downTotal < Infinity) {
        const useUp = upTotal <= downTotal;
        const exitWps = useUp ? upExit : downExit;
        const chosen = useUp ? upRoute : downRoute;
        const combined = [...exitWps, ...chosen.waypoints];
        return {
          reachable: true,
          waypoints: combined,
          roomSequence: chosen.roomSequence,
          blockingDoorIds: [],
          blockingDoorNames: [],
          estimatedDistance: measureWaypointDistance(combined),
        };
      }
      // If neither is reachable (e.g. closed door beyond landing), preserve informative error
      return !upRoute.reachable && upRoute.blockingDoorIds.length > 0 ? upRoute : downRoute;
    }
  }

  // 2. Match current floor strictly by player vertical height
  let matchedFloor = sortedFloors[0];
  let bestElevDiff = Infinity;
  for (const fl of sortedFloors) {
    const diff = Math.abs(fl.elevation - startPos[1]);
    if (diff < bestElevDiff) {
      bestElevDiff = diff;
      matchedFloor = fl;
    }
  }

  const matchedFloorId = matchedFloor?.id ?? 'floor-ground';
  const startRoom = resolveBestRoomForPoint(
    project,
    graph,
    matchedFloorId,
    startPos[0],
    startPos[2]
  );

  let startNode: string | null = startRoom ? startRoom.id : null;

  if (!startNode) {
    const isOnGroundHeight =
      groundFloor && startPos[1] <= groundFloor.elevation + 0.4;
    const insideGroundFootprint =
      isOnGroundHeight &&
      groundFloor.slabs.some(
        (s) =>
          startPos[0] >= s.x - 0.15 &&
          startPos[0] <= s.x + s.width + 0.15 &&
          startPos[2] >= s.z - 0.15 &&
          startPos[2] <= s.z + s.depth + 0.15
      );

    if (isOnGroundHeight && !insideGroundFootprint && graph.adjacency.has('exterior')) {
      startNode = 'exterior';
    } else {
      startNode = resolveNearestConnectedNode(project, graph, matchedFloorId, startPos);
    }
  }

  if (!startNode) {
    return {
      reachable: false,
      waypoints: [],
      roomSequence: [],
      blockingDoorIds: [],
      blockingDoorNames: [],
      reason: 'Could not resolve a connected navigation node from the player location.',
      estimatedDistance: 0,
    };
  }

  return solveWalkableFromNode(
    project,
    graph,
    geomSig,
    startPos,
    matchedFloorId,
    startNode,
    targetRoom,
    options
  );
}
