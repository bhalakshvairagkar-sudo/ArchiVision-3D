import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  clearGlbCache,
  DOOR_GLB_URL,
  getGlbCacheStats,
  parseGlbBufferIntoCache,
  PRIORITY_GLB_ASSET_MAP,
} from '@/engine/assets/glbAssetCache';
import {
  generateProceduralHouse,
  GENERATOR_PRESETS,
  type StructureArchetype,
} from '@/engine/generator/proceduralLayout';
import { buildHouseGeometry } from '@/engine/geometry/houseBuilder';
import {
  clearNavigationCache,
  findNavigationRoute,
  getNavigationCacheStats,
  IndexedMinHeap,
} from '@/engine/navigation/roomNavigation';
import { createSampleHouseProject } from '@/engine/schema/sampleHouse';
import type { ProjectSchema } from '@/engine/schema/types';
import { validateProjectSchema } from '@/engine/schema/validate';

describe('Priority 1: House Orientation (0, 90, 180, 270 deg)', () => {
  const angles = [0, 90, 180, 270] as const;

  it('rotates spawn, rooms, walls, openings, stairs, furniture, and navigation across 0/90/180/270 degrees', () => {
    const baseInput = {
      ...GENERATOR_PRESETS['family-villa'].input,
      plotWidth: 18,
      plotLength: 18,
    };

    for (const deg of angles) {
      const project = generateProceduralHouse({
        ...baseInput,
        archetype: 'two-bay',
        orientationDeg: deg,
      });
      const issues = validateProjectSchema(project);
      expect(
        issues.filter((i) => i.severity === 'error'),
        `Orientation ${deg} had validation errors`
      ).toEqual([]);

      // Spawn moves to rotated facade exterior & faces inward toward center
      if (deg === 0) {
        expect(project.spawnPoint[2]).toBeGreaterThan(2);
        expect(Math.abs(project.spawnYaw)).toBeLessThan(0.01);
      } else if (deg === 90) {
        expect(project.spawnPoint[0]).toBeGreaterThan(2);
        expect(Math.abs(project.spawnYaw - Math.PI / 2)).toBeLessThan(0.01);
      } else if (deg === 180) {
        expect(project.spawnPoint[2]).toBeLessThan(-2);
        expect(Math.abs(Math.abs(project.spawnYaw) - Math.PI)).toBeLessThan(0.01);
      } else if (deg === 270) {
        expect(project.spawnPoint[0]).toBeLessThan(-2);
        expect(Math.abs(project.spawnYaw + Math.PI / 2)).toBeLessThan(0.01);
      }

      // 3D Geometry builds with matching door count
      const geom = buildHouseGeometry(project);
      expect(geom.doors.length).toBeGreaterThanOrEqual(4);

      // End-to-end navigation works from rotated spawn to Living Room & upper Bedroom
      const living = project.rooms.find((r) => r.category === 'living')!;
      const bedroom = project.rooms.find((r) => r.category === 'bedroom')!;
      const r1 = findNavigationRoute(project.spawnPoint, living.id, project, {
        autoOpenDoors: true,
      });
      const r2 = findNavigationRoute(project.spawnPoint, bedroom.id, project, {
        autoOpenDoors: true,
      });
      expect(r1.reachable, `Living unreachable at ${deg}°: ${r1.reason}`).toBe(true);
      expect(r2.reachable, `Bedroom unreachable at ${deg}°: ${r2.reason}`).toBe(true);
    }
  });

  it('rotates all 4 structural archetypes cleanly at 90° and 180°', () => {
    const archetypes: StructureArchetype[] = [
      'two-bay',
      'l-courtyard',
      'open-pavilion',
      'central-atrium',
    ];
    for (const arch of archetypes) {
      for (const deg of [90, 180] as const) {
        const proj = generateProceduralHouse({
          ...GENERATOR_PRESETS['family-villa'].input,
          plotWidth: 16,
          plotLength: 16,
          archetype: arch,
          orientationDeg: deg,
        });
        expect(validateProjectSchema(proj).filter((i) => i.severity === 'error')).toEqual(
          []
        );
        for (const room of proj.rooms) {
          const route = findNavigationRoute(proj.spawnPoint, room.id, proj, {
            autoOpenDoors: true,
          });
          expect(
            route.reachable,
            `${arch} @ ${deg}° failed for ${room.name}: ${route.reason}`
          ).toBe(true);
        }
      }
    }
  });
});

describe('Priority 2: Edge-Case Room Navigation Starts', () => {
  it('routes cleanly when starting mid-staircase, on upper landing margin, corridor, boundary, and balcony', () => {
    const project = createSampleHouseProject();
    const stair = project.stairs[0];
    const groundElev = project.floors[0].elevation;
    const firstElev = project.floors[1].elevation;
    const midY = (groundElev + firstElev) * 0.5;
    const midX = stair.start[0] + stair.direction[0] * stair.totalRun * 0.5;
    const midZ = stair.start[1] + stair.direction[1] * stair.totalRun * 0.5;

    // 1. Mid-staircase -> upper Master Bedroom AND downstairs Living Room
    const stairToBed = findNavigationRoute(
      [midX, midY, midZ],
      'room-bedroom-master',
      project,
      { autoOpenDoors: true }
    );
    const stairToLiving = findNavigationRoute(
      [midX, midY, midZ],
      'room-living',
      project,
      { autoOpenDoors: true }
    );
    expect(stairToBed.reachable, stairToBed.reason).toBe(true);
    expect(stairToLiving.reachable, stairToLiving.reason).toBe(true);

    // 2. Outside exact room bounds on First Floor (landing edge gap) -> resolves nearest upper node, never ground floor ID
    const landingRimRoute = findNavigationRoute(
      [stair.start[0] - 0.15, firstElev, stair.start[1] + 0.1],
      'room-bath-upper',
      project,
      { autoOpenDoors: true }
    );
    expect(landingRimRoute.roomSequence).not.toContain('floor-ground');
    expect(landingRimRoute.reachable, landingRimRoute.reason).toBe(true);

    // 3. Starting on upper floor hallway/landing ('room-upper-landing') -> reaches bedroom & downstairs bathroom
    const landingToGroundBath = findNavigationRoute(
      [2.6, firstElev, -1.8],
      'room-bath-ground',
      project,
      { autoOpenDoors: true }
    );
    expect(landingToGroundBath.reachable, landingToGroundBath.reason).toBe(true);

    // 4. Near shared room boundary between Living Room & Kitchen
    const boundaryRoute = findNavigationRoute(
      [-2.0, groundElev, 0.02],
      'room-bedroom-master',
      project,
      { autoOpenDoors: true }
    );
    expect(boundaryRoute.reachable, boundaryRoute.reason).toBe(true);

    // 5. Starting out on Front Balcony -> reaches interior Living Room cleanly
    const balcony = project.rooms.find((r) => r.category === 'balcony')!;
    const balconyStart: [number, number, number] = [
      balcony.bounds.x + balcony.bounds.width * 0.5,
      firstElev,
      balcony.bounds.z + balcony.bounds.depth * 0.5,
    ];
    const balconyToLiving = findNavigationRoute(balconyStart, 'room-living', project, {
      autoOpenDoors: true,
    });
    expect(balconyToLiving.reachable, balconyToLiving.reason).toBe(true);
  });
});

describe('Priority 3: Binary Min-Heap, Caching & Large Floor-Plan Benchmark', () => {
  it('maintains min-heap ordering with pushOrUpdate and pop', () => {
    const scores = new Float32Array([40, 12, 85, 5, 22, 17]);
    const heap = new IndexedMinHeap(scores.length, scores);
    for (let i = 0; i < scores.length; i++) heap.pushOrUpdate(i);

    // Decrease key of node 2 from 85 to 2
    scores[2] = 2;
    heap.pushOrUpdate(2);

    const popped: number[] = [];
    while (!heap.isEmpty()) popped.push(scores[heap.pop()]);
    expect(popped).toEqual([2, 5, 12, 17, 22, 40]);
  });

  it('caches navigation graphs & floor grids and invalidates when geometry or doors change', () => {
    clearNavigationCache();
    const project = createSampleHouseProject();

    findNavigationRoute(project.spawnPoint, 'room-bedroom-master', project, {
      autoOpenDoors: true,
    });
    const afterFirst = getNavigationCacheStats();
    expect(afterFirst.graphMisses).toBe(1);

    // Repeated call reuses cached graph & grids
    findNavigationRoute(project.spawnPoint, 'room-bedroom-master', project, {
      autoOpenDoors: true,
    });
    const afterSecond = getNavigationCacheStats();
    expect(afterSecond.graphHits).toBeGreaterThanOrEqual(1);
    expect(afterSecond.gridHits).toBeGreaterThanOrEqual(1);

    // Mutate door state (close Upper Bathroom's sole door) -> signature changes -> triggers fresh rebuild
    const modified: ProjectSchema = {
      ...project,
      openings: project.openings.map((o) =>
        o.id === 'open-bath-upper-door' ? { ...o, isOpen: false } : o
      ),
    };
    const closedResult = findNavigationRoute(modified.spawnPoint, 'room-bath-upper', modified, {
      autoOpenDoors: false,
    });
    expect(closedResult.reachable).toBe(false);
    expect(closedResult.blockingDoorIds).toContain('open-bath-upper-door');
    const afterInvalidation = getNavigationCacheStats();
    expect(afterInvalidation.graphMisses).toBeGreaterThan(afterSecond.graphMisses);
  });

  it('solves a large 50m x 50m floor plan cleanly under performance threshold', () => {
    clearNavigationCache();
    const largeHouse = generateProceduralHouse({
      ...GENERATOR_PRESETS['family-villa'].input,
      plotWidth: 50,
      plotLength: 50,
      archetype: 'central-atrium',
      orientationDeg: 0,
    });
    const bedroom = largeHouse.rooms.find((r) => r.category === 'bedroom')!;

    const t0 = performance.now();
    const route = findNavigationRoute(largeHouse.spawnPoint, bedroom.id, largeHouse, {
      autoOpenDoors: true,
    });
    const elapsedMs = performance.now() - t0;

    expect(route.reachable, route.reason).toBe(true);
    expect(elapsedMs).toBeLessThan(250);
  });
});

describe('Priority 4: Extended Architectural Schema Validation', () => {
  it('keeps clean baseline projects free of blocking errors', () => {
    const sample = createSampleHouseProject();
    expect(validateProjectSchema(sample).filter((i) => i.severity === 'error')).toEqual([]);
  });

  it('detects room overlaps, out-of-plot rooms, crossing walls, invalid openings, stair & floor issues, and out-of-room furniture', () => {
    const base = createSampleHouseProject();

    const broken: ProjectSchema = {
      ...base,
      floors: [
        base.floors[0],
        // Inverted floor elevation
        { ...base.floors[1], elevation: 0.1 },
      ],
      rooms: [
        ...base.rooms,
        // Overlaps Living Room & extends past plot
        {
          id: 'room-bad',
          name: 'Rogue Extension',
          floorId: base.floors[0].id,
          category: 'bedroom',
          bounds: { x: -3.0, z: 0.0, width: 12.0, depth: 8.0 },
          floorMaterial: 'wood-oak',
          lightOn: true,
        },
      ],
      walls: [
        ...base.walls,
        // Crosses through interior of ground partition wall
        {
          id: 'wall-crossing',
          name: 'Crossing Partition',
          floorId: base.floors[0].id,
          start: [-4.5, -2.5],
          end: [4.5, 4.5],
          thickness: 0.15,
          height: 2.8,
          isExterior: false,
          material: 'plaster-cream',
        },
      ],
      openings: [
        ...base.openings,
        {
          id: 'open-narrow',
          name: 'Too-Narrow Door',
          wallId: base.openings[0].wallId,
          kind: 'door',
          offset: 1.5,
          width: 0.55,
          height: 1.85,
          sillHeight: 0,
          isOpen: true,
        },
      ],
      furniture: [
        ...base.furniture,
        {
          id: 'furn-outside',
          name: 'Stray Chair',
          floorId: base.floors[0].id,
          roomId: 'room-living',
          kind: 'chair',
          position: [20, 0, 20],
          rotationY: 0,
          dimensions: [0.5, 0.8, 0.5],
          primaryMaterial: 'wood-oak',
          collidable: true,
        },
      ],
    };

    const issues = validateProjectSchema(broken);
    const codes = new Set(issues.map((i) => i.code));
    expect(codes.has('floor-elevation-inverted')).toBe(true);
    expect(codes.has('room-overlap')).toBe(true);
    expect(codes.has('room-outside-plot')).toBe(true);
    expect(codes.has('wall-crossing-intersection')).toBe(true);
    expect(codes.has('doorway-narrow-clearance')).toBe(true);
    expect(codes.has('doorway-low-headroom')).toBe(true);
    expect(codes.has('stair-rise-mismatch')).toBe(true);
    expect(codes.has('furniture-outside-room')).toBe(true);
  });
});

describe('Priority 5: GLB Asset Packaging & Caching System', () => {
  it('parses all prioritized furniture & door GLB files from public/assets/models into cache', async () => {
    clearGlbCache();
    const urls = [
      DOOR_GLB_URL,
      ...Object.values(PRIORITY_GLB_ASSET_MAP).filter((u): u is string => Boolean(u)),
    ];

    for (const url of urls) {
      const diskPath = path.resolve(process.cwd(), 'public', url.replace(/^\//, ''));
      expect(fs.existsSync(diskPath), `Missing GLB asset on disk: ${diskPath}`).toBe(true);
      const buf = fs.readFileSync(diskPath);
      expect(buf.readUInt32LE(0)).toBe(0x46546c67); // 'glTF' magic header

      const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
      const parsed = await parseGlbBufferIntoCache(url, ab);
      expect(parsed.partCount).toBeGreaterThanOrEqual(4);
      expect(parsed.boundsSize.x).toBeGreaterThan(0.1);
      expect(parsed.boundsSize.y).toBeGreaterThan(0.1);

      // Re-parsing / hitting cache increments cache hits without duplicating entry
      const second = await parseGlbBufferIntoCache(url, ab);
      expect(second).toBe(parsed);
    }

    const stats = getGlbCacheStats();
    expect(stats.loadedCount).toBe(urls.length);
    expect(stats.hits).toBe(urls.length);
  });
});
