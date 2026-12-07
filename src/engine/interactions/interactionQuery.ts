import type {
  FloorConfig,
  ProjectSchema,
  Vec3,
} from '@/engine/schema/types';
import { wallLength } from '@/engine/schema/validate';

export type InteractionActionType =
  | 'door'
  | 'window'
  | 'light-switch'
  | 'curtain'
  | 'ceiling-fan'
  | 'appliance'
  | 'inspect';

export interface InteractionTarget {
  id: string;
  entityKind: 'opening' | 'fixture' | 'furniture';
  actionType: InteractionActionType;
  label: string;
  sublabel?: string;
  distance: number;
  worldPoint: Vec3;
  score: number;
}

export type RaycastFn = (
  origin: Vec3,
  dir: Vec3,
  maxDistance: number
) => number | null;

function openingWorldCenter(
  wallStart: [number, number],
  wallEnd: [number, number],
  offset: number,
  worldY: number
): Vec3 {
  const dx = wallEnd[0] - wallStart[0];
  const dz = wallEnd[1] - wallStart[1];
  const len = Math.hypot(dx, dz) || 1;
  return [
    wallStart[0] + (dx / len) * offset,
    worldY,
    wallStart[1] + (dz / len) * offset,
  ];
}

/**
 * Finds the best reachable interactive object (door, switch, window, curtain,
 * fan, appliance, or inspectable furniture) within range and line of sight.
 */
export function findBestInteractionTarget(
  eyePos: Vec3,
  lookDir: Vec3,
  project: ProjectSchema,
  raycast?: RaycastFn
): InteractionTarget | null {
  const floorMap = new Map<string, FloorConfig>(
    project.floors.map((f) => [f.id, f])
  );
  const wallMap = new Map(project.walls.map((w) => [w.id, w]));
  const roomMap = new Map(project.rooms.map((r) => [r.id, r]));

  const candidates: InteractionTarget[] = [];

  const evaluateCandidate = (
    id: string,
    entityKind: InteractionTarget['entityKind'],
    actionType: InteractionActionType,
    label: string,
    sublabel: string | undefined,
    worldPoint: Vec3,
    maxRange: number,
    minAlignment: number,
    priorityBoost: number
  ) => {
    const dx = worldPoint[0] - eyePos[0];
    const dy = worldPoint[1] - eyePos[1];
    const dz = worldPoint[2] - eyePos[2];
    const dist = Math.hypot(dx, dy, dz);
    if (dist > maxRange || dist < 0.05) return;

    const dir: Vec3 = [dx / dist, dy / dist, dz / dist];
    const dot =
      dir[0] * lookDir[0] + dir[1] * lookDir[1] + dir[2] * lookDir[2];
    if (dot < minAlignment) return;

    // Wall/occlusion check via Rapier raycast if provided
    if (raycast && dist > 0.45) {
      const hitDist = raycast(eyePos, dir, dist - 0.15);
      // If something solid is well in front of the target point, skip
      if (hitDist !== null && hitDist < dist - 0.42) {
        return;
      }
    }

    const score = dot * 2.0 - dist * 0.25 + priorityBoost;
    candidates.push({
      id,
      entityKind,
      actionType,
      label,
      sublabel,
      distance: dist,
      worldPoint,
      score,
    });
  };

  // 1. Doors & Windows
  for (const op of project.openings) {
    if (op.kind === 'archway') continue;
    const wall = wallMap.get(op.wallId);
    if (!wall) continue;
    const floor = floorMap.get(wall.floorId);
    if (!floor || wallLength(wall) < 0.1) continue;

    if (op.kind === 'door') {
      const targetY = floor.elevation + op.sillHeight + 1.05;
      const wp = openingWorldCenter(wall.start, wall.end, op.offset, targetY);
      evaluateCandidate(
        op.id,
        'opening',
        'door',
        `${op.isOpen ? 'Close' : 'Open'} ${op.name}`,
        op.isOpen ? 'Door is Open' : 'Door is Closed',
        wp,
        2.6,
        0.74,
        1.2
      );
    } else if (op.kind === 'window') {
      const targetY = floor.elevation + op.sillHeight + op.height * 0.5;
      const wp = openingWorldCenter(wall.start, wall.end, op.offset, targetY);
      evaluateCandidate(
        op.id,
        'opening',
        'window',
        `${op.isOpen ? 'Close' : 'Open'} ${op.name}`,
        op.isOpen ? 'Window Sash Open' : 'Window Sash Closed',
        wp,
        2.6,
        0.78,
        0.95
      );
    }
  }

  // 2. Interactive Fixtures (light switches, ceiling fans, curtains)
  for (const fix of project.fixtures) {
    const floor = floorMap.get(fix.floorId);
    if (!floor) continue;
    const wp: Vec3 = [
      fix.position[0],
      floor.elevation + fix.position[1],
      fix.position[2],
    ];

    if (fix.kind === 'light-switch') {
      const targetRoom = fix.targetRoomId ? roomMap.get(fix.targetRoomId) : undefined;
      const isLit = targetRoom ? targetRoom.lightOn : fix.isOn;
      evaluateCandidate(
        fix.id,
        'fixture',
        'light-switch',
        `${isLit ? 'Turn Off' : 'Turn On'} ${targetRoom?.name ?? 'Room'} Light`,
        isLit ? 'Light: ON' : 'Light: OFF',
        wp,
        2.4,
        0.74,
        1.35
      );
    } else if (fix.kind === 'ceiling-fan') {
      evaluateCandidate(
        fix.id,
        'fixture',
        'ceiling-fan',
        `${fix.isOn ? 'Turn Off' : 'Turn On'} ${fix.name}`,
        fix.isOn ? 'Fan Spinning' : 'Fan Off',
        wp,
        3.9,
        0.7,
        1.0
      );
    } else if (fix.kind === 'curtain') {
      evaluateCandidate(
        fix.id,
        'fixture',
        'curtain',
        `${fix.isOn ? 'Close' : 'Open'} ${fix.name}`,
        fix.isOn ? 'Curtains Open' : 'Curtains Drawn',
        wp,
        2.8,
        0.76,
        1.05
      );
    }
  }

  // 3. Interactive Appliances & Inspectable Furniture
  for (const item of project.furniture) {
    const floor = floorMap.get(item.floorId);
    if (!floor) continue;
    const wp: Vec3 = [
      item.position[0],
      floor.elevation + item.position[1] + Math.min(1.1, item.dimensions[1] * 0.6),
      item.position[2],
    ];

    if (item.interactive) {
      evaluateCandidate(
        item.id,
        'furniture',
        'appliance',
        `${item.isActive ? 'Turn Off' : 'Turn On'} ${item.name}`,
        item.isActive ? 'Power: ON' : 'Power: Standby',
        wp,
        2.6,
        0.78,
        1.15
      );
    } else {
      evaluateCandidate(
        item.id,
        'furniture',
        'inspect',
        `Inspect ${item.name}`,
        `${item.dimensions[0].toFixed(2)}m × ${item.dimensions[1].toFixed(2)}m × ${item.dimensions[2].toFixed(2)}m`,
        wp,
        2.3,
        0.88,
        0.2
      );
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0];
}
