import { describe, expect, it } from 'vitest';
import { ASSET_MANIFEST } from '@/assets/manifests/assetManifest';
import { buildExportSceneGroup } from '@/engine/exporters/glbExporter';
import {
  parseImportedProjectJson,
  serializeProjectJson,
} from '@/engine/exporters/jsonExporter';
import {
  generateHouseStructureOptions,
  generateProceduralHouse,
  GENERATOR_PRESETS,
} from '@/engine/generator/proceduralLayout';
import { buildHouseGeometry } from '@/engine/geometry/houseBuilder';
import { subtractCutoutsFromSlabs } from '@/engine/geometry/slabWithVoid';
import { findBestInteractionTarget } from '@/engine/interactions/interactionQuery';
import {
  analyzeProjectRooms,
  findNavigationRoute,
} from '@/engine/navigation/roomNavigation';
import { segmentWallWithOpenings } from '@/engine/openings/wallSegmentation';
import {
  checkFurniturePlacement,
  snapCoordinate,
} from '@/engine/placement/furniturePlacement';
import { createSampleHouseProject } from '@/engine/schema/sampleHouse';
import { validateProjectSchema } from '@/engine/schema/validate';
import {
  buildCostBoqCsv,
  calculatePreliminaryCostEstimate,
  calculateResearchCostEstimate,
} from '@/features/cost-estimator/costEstimator';
import { formatLength, toMeters } from '@/utils/units';

describe('Unit conversion helpers', () => {
  it('converts feet to metres and formats both units cleanly', () => {
    expect(toMeters(10, 'm')).toBe(10);
    expect(toMeters(10, 'ft')).toBeCloseTo(3.048, 3);
    expect(formatLength(3.0, 'm')).toBe('3.00 m');
    expect(formatLength(3.048, 'ft')).toBe(`10' 0"`);
  });
});

describe('Wall segmentation with real openings', () => {
  it('splits a wall around a doorway leaving a passable gap from floor to door height', () => {
    const result = segmentWallWithOpenings(
      {
        id: 'w1',
        name: 'Test Wall',
        floorId: 'f1',
        start: [0, 0],
        end: [6, 0],
        thickness: 0.2,
        height: 3.0,
        isExterior: true,
        material: 'stucco-warm',
      },
      0.3,
      [
        {
          id: 'd1',
          name: 'Door 1',
          wallId: 'w1',
          kind: 'door',
          offset: 3.0,
          width: 1.0,
          height: 2.1,
          sillHeight: 0,
          isOpen: true,
        },
      ]
    );

    // Expect left pier (0..2.5), lintel (2.5..3.5, y:2.1..3.0), right pier (3.5..6.0)
    expect(result.wallBoxes).toHaveLength(3);
    const leftPier = result.wallBoxes[0];
    const lintel = result.wallBoxes[1];
    const rightPier = result.wallBoxes[2];

    expect(leftPier.size[0]).toBeCloseTo(2.5, 4);
    expect(rightPier.size[0]).toBeCloseTo(2.5, 4);
    expect(lintel.size[0]).toBeCloseTo(1.0, 4);
    expect(lintel.size[1]).toBeCloseTo(0.9, 4);
    expect(lintel.center[1]).toBeCloseTo(0.3 + 2.1 + 0.45, 4);

    // Ensure no wall box occupies the doorway gap at X=3.0, Y=1.2
    const blocksDoorway = result.wallBoxes.some((b) => {
      const minX = b.center[0] - b.size[0] / 2;
      const maxX = b.center[0] + b.size[0] / 2;
      const minY = b.center[1] - b.size[1] / 2;
      const maxY = b.center[1] + b.size[1] / 2;
      return 3.0 > minX && 3.0 < maxX && 1.2 > minY && 1.2 < maxY;
    });
    expect(blocksDoorway).toBe(false);
  });

  it('creates sill and lintel around a window opening', () => {
    const result = segmentWallWithOpenings(
      {
        id: 'w2',
        name: 'Window Wall',
        floorId: 'f1',
        start: [0, 0],
        end: [4, 0],
        thickness: 0.2,
        height: 3.0,
        isExterior: true,
        material: 'stucco-warm',
      },
      0,
      [
        {
          id: 'win1',
          name: 'Window 1',
          wallId: 'w2',
          kind: 'window',
          offset: 2.0,
          width: 1.5,
          height: 1.2,
          sillHeight: 0.9,
          isOpen: false,
        },
      ]
    );

    // Left pier, sill, lintel, right pier
    expect(result.wallBoxes).toHaveLength(4);
    expect(result.windows).toHaveLength(1);
  });
});

describe('Slab cutout subtraction', () => {
  it('punches a stairwell void out of a floor slab cleanly', () => {
    const pieces = subtractCutoutsFromSlabs(
      [{ id: 's1', x: 0, z: 0, width: 10, depth: 10 }],
      [{ id: 'c1', x: 7, z: 2, width: 2, depth: 5 }]
    );

    const totalArea = pieces.reduce((sum, p) => sum + p.width * p.depth, 0);
    expect(totalArea).toBeCloseTo(100 - 10, 4);

    // Verify no slab piece covers the stairwell center (8, 4.5)
    const coversVoid = pieces.some(
      (p) => 8 > p.x && 8 < p.x + p.width && 4.5 > p.z && 4.5 < p.z + p.depth
    );
    expect(coversVoid).toBe(false);
  });
});

describe('Sample two-storey house schema & geometry', () => {
  it('validates with zero errors and generates all architectural zones', () => {
    const project = createSampleHouseProject();
    const issues = validateProjectSchema(project);
    const errors = issues.filter((i) => i.severity === 'error');
    expect(errors).toEqual([]);

    const geom = buildHouseGeometry(project);
    expect(geom.boxes.length).toBeGreaterThan(50);
    expect(geom.doors.length).toBeGreaterThanOrEqual(6);
    expect(geom.windows.length).toBeGreaterThanOrEqual(7);

    // Verify stairs connect ground floor (0.30m) to first floor (3.50m)
    const steps = geom.boxes.filter((b) => b.role === 'stair-step');
    expect(steps).toHaveLength(16);
    const topStep = steps[steps.length - 1];
    expect(topStep.center[1] + topStep.size[1] / 2).toBeCloseTo(3.5, 3);
    expect(project.fixtures.length).toBeGreaterThanOrEqual(10);
  });
});

describe('Interaction query reachability', () => {
  it('targets the main entrance door when standing in front and looking at it', () => {
    const project = createSampleHouseProject();
    // Main entrance door is at X=-0.6, Z=4.5, handle Y=0.3+1.05=1.35
    const target = findBestInteractionTarget(
      [-0.6, 1.65, 5.8],
      [0, -0.2, -0.98],
      project
    );
    expect(target).not.toBeNull();
    expect(target?.id).toBe('open-front-door');
    expect(target?.actionType).toBe('door');
  });

  it('skips targets occluded by a wall raycast hit', () => {
    const project = createSampleHouseProject();
    const target = findBestInteractionTarget(
      [-0.6, 1.65, 5.8],
      [0, -0.2, -0.98],
      project,
      () => 0.4 // simulated solid wall 0.4m in front of camera
    );
    expect(target).toBeNull();
  });

  it('targets a light switch when standing near it inside the living room', () => {
    const project = createSampleHouseProject();
    // Living room switch is at [0.16, 0.3 + 1.25 = 1.55, 4.37]
    const target = findBestInteractionTarget(
      [0.16, 1.65, 3.2],
      [0, -0.08, 0.99],
      project
    );
    expect(target).not.toBeNull();
    expect(target?.id).toBe('fix-sw-living');
    expect(target?.actionType).toBe('light-switch');
  });
});

describe('Procedural house layout generator', () => {
  it('generates valid schema and 3D geometry for all built-in presets', () => {
    for (const preset of Object.values(GENERATOR_PRESETS)) {
      const generated = generateProceduralHouse(preset.input);
      const issues = validateProjectSchema(generated);
      const errors = issues.filter((i) => i.severity === 'error');
      expect(errors).toEqual([]);

      const geom = buildHouseGeometry(generated);
      expect(geom.boxes.length).toBeGreaterThan(20);
      expect(geom.doors.length).toBeGreaterThanOrEqual(2);
      if (preset.input.floorCount === 2) {
        expect(generated.stairs).toHaveLength(1);
        expect(generated.floors[1].cutouts).toHaveLength(1);
      } else {
        expect(generated.stairs).toHaveLength(0);
      }
    }
  });

  it('clamps oversized room requirements cleanly inside custom plot dimensions', () => {
    const generated = generateProceduralHouse({
      ...GENERATOR_PRESETS['compact-courtyard'].input,
      plotWidth: 12,
      plotLength: 14,
      rooms: [
        {
          id: 'r1',
          name: 'Large Living',
          category: 'living',
          targetWidth: 9.0,
          targetDepth: 8.0,
          floorPreference: 'ground',
        },
        {
          id: 'r2',
          name: 'Kitchen',
          category: 'kitchen',
          targetWidth: 6.0,
          targetDepth: 5.0,
          floorPreference: 'ground',
        },
      ],
    });
    const issues = validateProjectSchema(generated);
    expect(issues.filter((i) => i.severity === 'error')).toEqual([]);
    const maxRoomX = Math.max(
      ...generated.rooms.map((r) => r.bounds.x + r.bounds.width)
    );
    expect(maxRoomX).toBeLessThanOrEqual(generated.plot.width / 2);
  });
});

describe('Asset manifest & furniture placement checks', () => {
  it('defines a complete manifest with unique asset IDs and bounds', () => {
    expect(ASSET_MANIFEST.length).toBeGreaterThanOrEqual(15);
    const ids = new Set(ASSET_MANIFEST.map((a) => a.assetId));
    expect(ids.size).toBe(ASSET_MANIFEST.length);
  });

  it('snaps coordinates and flags out-of-room and intersecting placements', () => {
    expect(snapCoordinate(1.23, 0.25)).toBeCloseTo(1.25, 4);
    expect(snapCoordinate(1.23, 0.1)).toBeCloseTo(1.2, 4);

    const project = createSampleHouseProject();
    // Moving sofa outside house perimeter should trigger outside-room warning
    const sofa = project.furniture.find((f) => f.id === 'furn-living-sofa')!;
    const outWarnings = checkFurniturePlacement(
      { ...sofa, position: [-10.0, 0, 2.0] },
      project
    );
    expect(outWarnings.some((w) => w.code === 'outside-room')).toBe(true);

    // Moving sofa on top of coffee table should trigger intersects-furniture warning
    const table = project.furniture.find((f) => f.id === 'furn-living-coffee-table')!;
    const overlapWarnings = checkFurniturePlacement(
      { ...sofa, position: [...table.position] },
      project
    );
    expect(overlapWarnings.some((w) => w.code === 'intersects-furniture')).toBe(true);
  });
});

describe('Exporters & preliminary cost estimator', () => {
  it('round-trips project schema JSON with validation', () => {
    const project = createSampleHouseProject();
    const json = serializeProjectJson(project);
    const { project: parsed, error } = parseImportedProjectJson(json);
    expect(error).toBeUndefined();
    expect(parsed?.name).toBe(project.name);
    expect(parsed?.rooms.length).toBe(project.rooms.length);
  });

  it('builds a valid Three.js export scene group with meshes and triangles', () => {
    const project = createSampleHouseProject();
    const { group, meshCount, triangleCount } = buildExportSceneGroup(project);
    expect(meshCount).toBeGreaterThan(60);
    expect(triangleCount).toBe(meshCount * 12);
    expect(group.children.length).toBe(meshCount);
  });

  it('computes indicative cost breakdown across structural, finishing, MEP, and interior', () => {
    const project = createSampleHouseProject();
    const est = calculatePreliminaryCostEstimate(project, {
      tier: 'premium',
      baseRatePerSqM: 1200,
      currencySymbol: '$',
    });
    expect(est.builtUpAreaSqM).toBeGreaterThan(120);
    expect(est.totalEstimatedCost).toBe(
      est.structuralCost +
        est.finishingCost +
        est.electricalPlumbingCost +
        est.interiorAllowancesCost
    );
  });

  it('computes research-based BOQ quantities, regional benchmarks, and finish sensitivity', () => {
    const project = createSampleHouseProject();
    const inEst = calculateResearchCostEstimate(project, {
      region: 'IN',
      cityIndexId: 'in-tier2',
      tier: 'standard',
      contingencyPercent: 5,
      includeDesignPermits: true,
      includeInteriorFurniture: true,
    });
    const usEst = calculateResearchCostEstimate(project, {
      region: 'US',
      cityIndexId: 'us-national',
      tier: 'standard',
      contingencyPercent: 5,
      includeDesignPermits: true,
      includeInteriorFurniture: true,
    });

    expect(inEst.stages).toHaveLength(7);
    expect(inEst.takeoff.rccVolumeCuM).toBeGreaterThan(20);
    expect(inEst.materialQuantities.cementBags50Kg).toBeGreaterThan(300);
    expect(inEst.materialQuantities.tmtSteelTonnes).toBeGreaterThan(2);
    expect(inEst.hardConstructionCost).toBe(
      inEst.stages.reduce((sum, s) => sum + s.cost, 0)
    );
    expect(inEst.grandTotalCost).toBe(
      inEst.hardConstructionCost +
        inEst.interiorFurnishingCost +
        inEst.designPermitsCost +
        inEst.contingencyCost
    );
    // India Standard (~₹2,350/sq ft) and US Standard (~$162/sq ft) stay close to benchmark targets
    expect(inEst.costPerSqFtHard).toBeGreaterThan(1700);
    expect(inEst.costPerSqFtHard).toBeLessThan(3200);
    expect(usEst.costPerSqFtHard).toBeGreaterThan(120);
    expect(usEst.costPerSqFtHard).toBeLessThan(230);

    // Changing floor finishes from concrete to travertine marble increases Stage 6 finishing cost
    const concreteProject = {
      ...project,
      rooms: project.rooms.map((r) => ({ ...r, floorMaterial: 'concrete-smooth' as const })),
    };
    const marbleProject = {
      ...project,
      rooms: project.rooms.map((r) => ({ ...r, floorMaterial: 'tile-marble' as const })),
    };
    const concreteEst = calculateResearchCostEstimate(concreteProject, {
      region: 'IN',
      tier: 'standard',
    });
    const marbleEst = calculateResearchCostEstimate(marbleProject, {
      region: 'IN',
      tier: 'standard',
    });
    const concreteFin = concreteEst.stages.find((s) => s.id === 'finishes')!.cost;
    const marbleFin = marbleEst.stages.find((s) => s.id === 'finishes')!.cost;
    expect(marbleFin).toBeGreaterThan(concreteFin);

    const csv = buildCostBoqCsv(project, inEst);
    expect(csv).toContain('ArchiVision 3D - Quantity Takeoff & Research Cost Estimate');
    expect(csv).toContain('TMT Reinforcement Steel (Fe-500D)');
  });
});

describe('Room Navigation System', () => {
  it('routes from exterior spawn to Living Room, Ground Bath, Master Bedroom, Upper Bath, and Front Balcony', () => {
    const project = createSampleHouseProject();
    const meta = analyzeProjectRooms(project);
    expect(meta.length).toBe(project.rooms.length);

    for (const roomId of [
      'room-living',
      'room-kitchen',
      'room-bath-ground',
      'room-bedroom-master',
      'room-bath-upper',
      'room-balcony',
    ]) {
      const route = findNavigationRoute(project.spawnPoint, roomId, project, {
        autoOpenDoors: false,
      });
      expect(route.reachable).toBe(true);
      expect(route.waypoints.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('detects closed doors when autoOpenDoors is false and clears when autoOpenDoors is true', () => {
    const project = createSampleHouseProject();
    // Close both exterior doors (front & rear patio) to test exterior -> interior door blocking
    project.openings = project.openings.map((o) =>
      o.id === 'open-front-door' || o.id === 'open-rear-patio-door'
        ? { ...o, isOpen: false }
        : o
    );

    const blocked = findNavigationRoute(
      project.spawnPoint,
      'room-living',
      project,
      { autoOpenDoors: false }
    );
    expect(blocked.reachable).toBe(false);
    expect(blocked.blockingDoorIds.length).toBeGreaterThanOrEqual(1);

    const autoAllowed = findNavigationRoute(
      project.spawnPoint,
      'room-living',
      project,
      { autoOpenDoors: true }
    );
    expect(autoAllowed.reachable).toBe(true);
  });

  it('reports unreachable for an isolated room with no doorways', () => {
    const project = createSampleHouseProject();
    project.rooms.push({
      id: 'room-isolated',
      name: 'Sealed Vault',
      floorId: 'floor-ground',
      category: 'hallway',
      bounds: { x: 10, z: 10, width: 3, depth: 3 },
      floorMaterial: 'concrete-smooth',
      lightOn: false,
    });

    const route = findNavigationRoute(
      project.spawnPoint,
      'room-isolated',
      project,
      { autoOpenDoors: true }
    );
    expect(route.reachable).toBe(false);
  });

  it('navigates all rooms in a dynamically generated two-storey house', () => {
    const generated = generateProceduralHouse(GENERATOR_PRESETS['modern-duplex'].input);
    for (const room of generated.rooms) {
      const route = findNavigationRoute(
        generated.spawnPoint,
        room.id,
        generated,
        { autoOpenDoors: true }
      );
      expect(route.reachable).toBe(true);
    }
  });

  it('generates 4 distinct valid and fully navigable structural options from user requirements', () => {
    const input = GENERATOR_PRESETS['family-villa'].input;
    const options = generateHouseStructureOptions(input);
    expect(options).toHaveLength(4);

    for (const opt of options) {
      const issues = validateProjectSchema(opt.project);
      expect(issues.filter((i) => i.severity === 'error')).toEqual([]);

      // Every requested user room name must exist in the generated design
      for (const req of input.rooms) {
        expect(opt.project.rooms.some((r) => r.name === req.name)).toBe(true);
      }

      // Every room in every structural option must be reachable via Room Navigation
      for (const room of opt.project.rooms) {
        const route = findNavigationRoute(
          opt.project.spawnPoint,
          room.id,
          opt.project,
          { autoOpenDoors: true }
        );
        expect(
          route.reachable,
          `${opt.archetype} -> ${room.name} (${room.id}): ${route.reason ?? 'unreachable'}`
        ).toBe(true);
      }
    }
  });
});
