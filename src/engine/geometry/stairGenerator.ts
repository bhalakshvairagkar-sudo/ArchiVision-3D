import type { BoxMeshSpec } from '@/engine/geometry/types';
import type { StairConfig } from '@/engine/schema/types';
import { ARCHITECTURAL_DEFAULTS } from '@/engine/schema/defaults';

export function buildStairGeometry(
  stair: StairConfig,
  fromElevation: number
): BoxMeshSpec[] {
  const boxes: BoxMeshSpec[] = [];
  const stepCount = Math.max(1, stair.stepCount);
  const stepRise = stair.totalRise / stepCount;
  const stepTread = stair.totalRun / stepCount;

  const dirLen = Math.hypot(stair.direction[0], stair.direction[1]) || 1;
  const ux = stair.direction[0] / dirLen;
  const uz = stair.direction[1] / dirLen;
  const rotationY = Math.atan2(-uz, ux);

  // Normal vector perpendicular to stair direction in XZ plane
  const nx = -uz;
  const nz = ux;

  // Individual solid steps (with slight downward skirt so there are no visible gaps)
  for (let i = 0; i < stepCount; i++) {
    const stepTopY = fromElevation + (i + 1) * stepRise;
    const stepThickness = i === 0 ? stepRise : stepRise * 1.4;
    const stepCenterY = stepTopY - stepThickness / 2;
    const dist = (i + 0.5) * stepTread;

    boxes.push({
      id: `${stair.id}__step_${i}`,
      entityId: stair.id,
      entityKind: 'stair',
      floorId: stair.fromFloorId,
      center: [stair.start[0] + ux * dist, stepCenterY, stair.start[1] + uz * dist],
      size: [stepTread + 0.01, stepThickness, stair.width],
      rotationY,
      material: stair.treadMaterial,
      collidable: true,
      castShadow: true,
      receiveShadow: true,
      role: 'stair-step',
    });
  }

  // Side stringers / guard curbs & handrails
  if (stair.hasHandrails) {
    const railHeight = ARCHITECTURAL_DEFAULTS.handrailHeight;
    const postCount = Math.min(6, Math.max(2, Math.floor(stepCount / 3) + 1));
    const halfW = stair.width / 2 + 0.03;

    for (const side of [-1, 1] as const) {
      const sideLabel = side === -1 ? 'l' : 'r';

      // Vertical posts along the stair edge
      for (let p = 0; p < postCount; p++) {
        const t = postCount === 1 ? 0 : p / (postCount - 1);
        const dist = t * stair.totalRun;
        const baseY = fromElevation + t * stair.totalRise;
        boxes.push({
          id: `${stair.id}__post_${sideLabel}_${p}`,
          entityId: stair.id,
          entityKind: 'stair',
          floorId: stair.fromFloorId,
          center: [
            stair.start[0] + ux * dist + nx * side * halfW,
            baseY + railHeight / 2,
            stair.start[1] + uz * dist + nz * side * halfW,
          ],
          size: [0.05, railHeight, 0.05],
          rotationY,
          material: stair.stringerMaterial,
          collidable: true,
          castShadow: true,
          receiveShadow: true,
          role: 'handrail',
        });
      }

      // Stepped handrail barrier blocks for clean sloped railing collision + aesthetics
      const segments = 6;
      const segRun = stair.totalRun / segments;
      const segRise = stair.totalRise / segments;
      for (let s = 0; s < segments; s++) {
        const dist = (s + 0.5) * segRun;
        const midY = fromElevation + (s + 0.5) * segRise + railHeight;
        boxes.push({
          id: `${stair.id}__rail_${sideLabel}_${s}`,
          entityId: stair.id,
          entityKind: 'stair',
          floorId: stair.fromFloorId,
          center: [
            stair.start[0] + ux * dist + nx * side * halfW,
            midY,
            stair.start[1] + uz * dist + nz * side * halfW,
          ],
          size: [segRun + 0.05, 0.06, 0.05],
          rotationY,
          material: stair.stringerMaterial,
          collidable: true,
          castShadow: true,
          receiveShadow: true,
          role: 'handrail',
        });
      }

      // Solid waist-high side guard wall/curb along stair edge to prevent falling sideways
      for (let s = 0; s < segments; s++) {
        const dist = (s + 0.5) * segRun;
        const midY = fromElevation + (s + 0.5) * segRise + 0.42;
        boxes.push({
          id: `${stair.id}__curb_${sideLabel}_${s}`,
          entityId: stair.id,
          entityKind: 'stair',
          floorId: stair.fromFloorId,
          center: [
            stair.start[0] + ux * dist + nx * side * halfW,
            midY,
            stair.start[1] + uz * dist + nz * side * halfW,
          ],
          size: [segRun + 0.02, 0.85, 0.04],
          rotationY,
          material: 'glass-clear',
          collidable: true,
          castShadow: false,
          receiveShadow: false,
          role: 'handrail',
        });
      }
    }
  }

  return boxes;
}
