import { subtractCutoutsFromSlabs } from '@/engine/geometry/slabWithVoid';
import { buildStairGeometry } from '@/engine/geometry/stairGenerator';
import type { BoxMeshSpec, DoorAssemblySpec, GeneratedHouseGeometry, WindowAssemblySpec } from '@/engine/geometry/types';
import { segmentWallWithOpenings } from '@/engine/openings/wallSegmentation';
import type { ProjectSchema } from '@/engine/schema/types';

export function buildHouseGeometry(project: ProjectSchema): GeneratedHouseGeometry {
  const boxes: BoxMeshSpec[] = [];
  const doors: DoorAssemblySpec[] = [];
  const windows: WindowAssemblySpec[] = [];

  const floorMap = new Map(project.floors.map((f) => [f.id, f]));

  // 1. Slabs & foundation per floor
  const sortedFloors = [...project.floors].sort((a, b) => a.levelIndex - b.levelIndex);
  for (const floor of sortedFloors) {
    const solidSlabs = subtractCutoutsFromSlabs(floor.slabs, floor.cutouts);
    for (const slab of solidSlabs) {
      const thick = slab.thickness ?? floor.slabThickness;
      boxes.push({
        id: `${floor.id}__slab_${slab.id}`,
        entityId: floor.id,
        entityKind: 'floor',
        floorId: floor.id,
        center: [slab.x + slab.width / 2, floor.elevation - thick / 2, slab.z + slab.depth / 2],
        size: [slab.width, thick, slab.depth],
        rotationY: 0,
        material: slab.material ?? 'concrete-smooth',
        collidable: true,
        castShadow: true,
        receiveShadow: true,
        role: 'slab',
      });

      // Foundation plinth under ground floor
      if (floor.levelIndex === 0 && project.plot.foundationHeight > 0.01) {
        const plinthBottom = project.plot.groundElevation;
        const plinthTop = floor.elevation - thick;
        const plinthH = Math.max(0.02, plinthTop - plinthBottom);
        if (plinthTop > plinthBottom + 0.01) {
          boxes.push({
            id: `${floor.id}__plinth_${slab.id}`,
            entityId: floor.id,
            entityKind: 'floor',
            floorId: floor.id,
            center: [slab.x + slab.width / 2, plinthBottom + plinthH / 2, slab.z + slab.depth / 2],
            size: [slab.width + 0.08, plinthH, slab.depth + 0.08],
            rotationY: 0,
            material: 'concrete-paver',
            collidable: true,
            castShadow: true,
            receiveShadow: true,
            role: 'foundation',
          });
        }
      }
    }
  }

  // 2. Top roof slab over the highest floor's interior footprint (hidden in dollhouse mode at render time)
  const topFloor = sortedFloors[sortedFloors.length - 1];
  if (topFloor) {
    const roofY = topFloor.elevation + topFloor.ceilingHeight;
    const roofThickness = 0.22;
    // Cover interior rooms (exclude open balcony slabs)
    const interiorRooms = project.rooms.filter(
      (r) => r.floorId === topFloor.id && r.category !== 'balcony' && r.category !== 'terrace'
    );
    if (interiorRooms.length > 0) {
      const balconyRooms = project.rooms.filter(
        (r) => r.floorId === topFloor.id && r.category === 'balcony'
      );
      const coverRooms = [...interiorRooms, ...balconyRooms];
      const minX = Math.min(...coverRooms.map((r) => r.bounds.x)) - 0.18;
      const maxX = Math.max(...coverRooms.map((r) => r.bounds.x + r.bounds.width)) + 0.18;
      const minZ = Math.min(...coverRooms.map((r) => r.bounds.z)) - 0.18;
      const maxZ = Math.max(...coverRooms.map((r) => r.bounds.z + r.bounds.depth)) + 0.18;
      const rw = maxX - minX;
      const rd = maxZ - minZ;

      boxes.push({
        id: 'roof__main_slab',
        entityId: topFloor.id,
        entityKind: 'floor',
        floorId: topFloor.id,
        center: [minX + rw / 2, roofY + roofThickness / 2, minZ + rd / 2],
        size: [rw, roofThickness, rd],
        rotationY: 0,
        material: 'concrete-white-frame',
        collidable: true,
        castShadow: true,
        receiveShadow: true,
        role: 'roof',
      });

      // Crisp architectural white concrete fascia / parapet trim
      const pH = 0.28;
      const pT = 0.2;
      const parapetY = roofY + roofThickness + pH / 2;
      boxes.push(
        {
          id: 'roof__parapet_n',
          entityId: topFloor.id,
          entityKind: 'floor',
          floorId: topFloor.id,
          center: [minX + rw / 2, parapetY, minZ + pT / 2],
          size: [rw, pH, pT],
          rotationY: 0,
          material: 'concrete-white-frame',
          collidable: true,
          castShadow: true,
          receiveShadow: true,
          role: 'roof',
        },
        {
          id: 'roof__parapet_s',
          entityId: topFloor.id,
          entityKind: 'floor',
          floorId: topFloor.id,
          center: [minX + rw / 2, parapetY, maxZ - pT / 2],
          size: [rw, pH, pT],
          rotationY: 0,
          material: 'concrete-white-frame',
          collidable: true,
          castShadow: true,
          receiveShadow: true,
          role: 'roof',
        },
        {
          id: 'roof__parapet_w',
          entityId: topFloor.id,
          entityKind: 'floor',
          floorId: topFloor.id,
          center: [minX + pT / 2, parapetY, minZ + rd / 2],
          size: [pT, pH, rd - pT * 2],
          rotationY: 0,
          material: 'concrete-white-frame',
          collidable: true,
          castShadow: true,
          receiveShadow: true,
          role: 'roof',
        },
        {
          id: 'roof__parapet_e',
          entityId: topFloor.id,
          entityKind: 'floor',
          floorId: topFloor.id,
          center: [maxX - pT / 2, parapetY, minZ + rd / 2],
          size: [pT, pH, rd - pT * 2],
          rotationY: 0,
          material: 'concrete-white-frame',
          collidable: true,
          castShadow: true,
          receiveShadow: true,
          role: 'roof',
        }
      );
    }
  }

  // 3. Walls segmented with real openings
  for (const wall of project.walls) {
    const floor = floorMap.get(wall.floorId);
    if (!floor) continue;
    const wallOpenings = project.openings.filter((o) => o.wallId === wall.id);
    const seg = segmentWallWithOpenings(wall, floor.elevation, wallOpenings);
    boxes.push(...seg.wallBoxes);
    doors.push(...seg.doors);
    windows.push(...seg.windows);
    for (const d of seg.doors) {
      boxes.push(...d.boxes);
    }
    for (const w of seg.windows) {
      boxes.push(...w.boxes);
    }
  }

  // 4. Staircases
  for (const stair of project.stairs) {
    const fromFloor = floorMap.get(stair.fromFloorId);
    if (!fromFloor) continue;
    boxes.push(...buildStairGeometry(stair, fromFloor.elevation));
  }

  // 5. Room finish floor overlays (thin 1cm architectural floor finish layer inside rooms)
  for (const room of project.rooms) {
    const floor = floorMap.get(room.floorId);
    if (!floor) continue;
    boxes.push({
      id: `${room.id}__floor_finish`,
      entityId: room.id,
      entityKind: 'room',
      floorId: room.floorId,
      center: [
        room.bounds.x + room.bounds.width / 2,
        floor.elevation + 0.004,
        room.bounds.z + room.bounds.depth / 2,
      ],
      size: [Math.max(0.1, room.bounds.width - 0.04), 0.008, Math.max(0.1, room.bounds.depth - 0.04)],
      rotationY: 0,
      material: room.floorMaterial,
      collidable: false,
      castShadow: false,
      receiveShadow: true,
      role: 'slab',
    });
  }

  // 6. Exterior hardscape & perimeter walls
  for (const ext of project.exterior) {
    if (ext.kind === 'tree' || ext.kind === 'planter') continue; // Rendered as rich multi-part vegetation
    boxes.push({
      id: `ext__${ext.id}`,
      entityId: ext.id,
      entityKind: 'exterior',
      center: ext.position,
      size: ext.dimensions,
      rotationY: ext.rotationY ?? 0,
      material: ext.material,
      collidable: ext.collidable,
      castShadow: ext.kind === 'boundary-wall' || ext.kind === 'step',
      receiveShadow: true,
      role: ext.kind === 'boundary-wall' ? 'parapet' : 'exterior',
    });
  }

  return { boxes, doors, windows };
}
