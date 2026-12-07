import RAPIER from '@dimforge/rapier3d-compat';
import type { GeneratedHouseGeometry } from '@/engine/geometry/types';
import { WALKTHROUGH_DEFAULTS } from '@/engine/schema/defaults';
import type { ProjectSchema, Vec3 } from '@/engine/schema/types';

let rapierInitPromise: Promise<typeof RAPIER> | null = null;

export function ensureRapierInit(): Promise<typeof RAPIER> {
  if (!rapierInitPromise) {
    rapierInitPromise = RAPIER.init().then(() => RAPIER);
  }
  return rapierInitPromise;
}

export interface PlayerStepInput {
  moveForward: number; // +1 forward, -1 backward
  moveRight: number;   // +1 right, -1 left
  sprint: boolean;
  jump: boolean;
  yaw: number;         // radians, 0 faces -Z
  dt: number;
  walkSpeed: number;
  sprintSpeed: number;
  allowJump: boolean;
}

export interface PlayerStepOutput {
  feetPosition: Vec3;
  grounded: boolean;
  verticalVelocity: number;
}

export class HousePhysicsWorld {
  readonly world: RAPIER.World;
  readonly playerBody: RAPIER.RigidBody;
  readonly playerCollider: RAPIER.Collider;
  readonly characterController: RAPIER.KinematicCharacterController;

  private staticColliders: RAPIER.Collider[] = [];
  private verticalVelocity = 0;
  private readonly capsuleRadius = WALKTHROUGH_DEFAULTS.capsuleRadius;
  private readonly capsuleHalfHeight =
    (WALKTHROUGH_DEFAULTS.capsuleTotalHeight - WALKTHROUGH_DEFAULTS.capsuleRadius * 2) / 2;

  constructor(spawnFeet: Vec3) {
    this.world = new RAPIER.World({ x: 0, y: -WALKTHROUGH_DEFAULTS.gravity, z: 0 });

    const centerOffsetY = this.capsuleHalfHeight + this.capsuleRadius;
    const bodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(
      spawnFeet[0],
      spawnFeet[1] + centerOffsetY,
      spawnFeet[2]
    );
    this.playerBody = this.world.createRigidBody(bodyDesc);

    const colliderDesc = RAPIER.ColliderDesc.capsule(
      this.capsuleHalfHeight,
      this.capsuleRadius
    );
    this.playerCollider = this.world.createCollider(colliderDesc, this.playerBody);

    this.characterController = this.world.createCharacterController(0.02);
    this.characterController.setUp({ x: 0, y: 1, z: 0 });
    this.characterController.setMaxSlopeClimbAngle((55 * Math.PI) / 180);
    this.characterController.setMinSlopeSlideAngle((60 * Math.PI) / 180);
    // Enables smooth climbing of 0.20m stairs and 0.10m porch steps
    this.characterController.enableAutostep(0.28, 0.14, true);
    // Prevents bouncing while descending stairs
    this.characterController.enableSnapToGround(0.35);
    this.characterController.setSlideEnabled(true);
  }

  get centerOffsetY(): number {
    return this.capsuleHalfHeight + this.capsuleRadius;
  }

  rebuildStaticColliders(geometry: GeneratedHouseGeometry, project: ProjectSchema): void {
    for (const col of this.staticColliders) {
      if (this.world.getCollider(col.handle)) {
        this.world.removeCollider(col, true);
      }
    }
    this.staticColliders = [];

    // Ground terrain plane (top at Y = groundElevation)
    const groundY = project.plot.groundElevation;
    const groundDesc = RAPIER.ColliderDesc.cuboid(45, 0.2, 45).setTranslation(
      0,
      groundY - 0.2,
      0
    );
    this.staticColliders.push(this.world.createCollider(groundDesc));

    // Procedural architectural & exterior boxes
    for (const box of geometry.boxes) {
      if (!box.collidable) continue;
      const [sx, sy, sz] = box.size;
      if (sx < 0.005 || sy < 0.005 || sz < 0.005) continue;

      const halfAngle = box.rotationY * 0.5;
      const desc = RAPIER.ColliderDesc.cuboid(sx * 0.5, sy * 0.5, sz * 0.5)
        .setTranslation(box.center[0], box.center[1], box.center[2])
        .setRotation({ x: 0, y: Math.sin(halfAngle), z: 0, w: Math.cos(halfAngle) });
      this.staticColliders.push(this.world.createCollider(desc));
    }

    // Furniture colliders
    const floorMap = new Map(project.floors.map((f) => [f.id, f]));
    for (const item of project.furniture) {
      if (!item.collidable) continue;
      const floor = floorMap.get(item.floorId);
      const baseElev = floor ? floor.elevation : 0;
      const [w, h, d] = item.dimensions;
      const halfAngle = item.rotationY * 0.5;
      const desc = RAPIER.ColliderDesc.cuboid(w * 0.5, h * 0.5, d * 0.5)
        .setTranslation(
          item.position[0],
          baseElev + item.position[1] + h * 0.5,
          item.position[2]
        )
        .setRotation({ x: 0, y: Math.sin(halfAngle), z: 0, w: Math.cos(halfAngle) });
      this.staticColliders.push(this.world.createCollider(desc));
    }

    // Tree trunk colliders
    for (const ext of project.exterior) {
      if (!ext.collidable || (ext.kind !== 'tree' && ext.kind !== 'planter')) continue;
      const desc = RAPIER.ColliderDesc.cuboid(0.32, 1.5, 0.32).setTranslation(
        ext.position[0],
        ext.position[1] + 1.5,
        ext.position[2]
      );
      this.staticColliders.push(this.world.createCollider(desc));
    }

    this.world.step();
  }

  teleportFeet(feetPos: Vec3): void {
    this.verticalVelocity = 0;
    this.playerBody.setNextKinematicTranslation({
      x: feetPos[0],
      y: feetPos[1] + this.centerOffsetY,
      z: feetPos[2],
    });
    this.playerBody.setTranslation(
      {
        x: feetPos[0],
        y: feetPos[1] + this.centerOffsetY,
        z: feetPos[2],
      },
      true
    );
  }

  stepPlayer(input: PlayerStepInput): PlayerStepOutput {
    const dt = Math.min(input.dt, 0.05);
    const speed = input.sprint ? input.sprintSpeed : input.walkSpeed;

    // Camera yaw=0 faces -Z; right is +X
    const sinY = Math.sin(input.yaw);
    const cosY = Math.cos(input.yaw);
    const forwardX = -sinY;
    const forwardZ = -cosY;
    const rightX = cosY;
    const rightZ = -sinY;

    let moveX = forwardX * input.moveForward + rightX * input.moveRight;
    let moveZ = forwardZ * input.moveForward + rightZ * input.moveRight;
    const horizLen = Math.hypot(moveX, moveZ);
    if (horizLen > 1) {
      moveX /= horizLen;
      moveZ /= horizLen;
    }

    const wasGrounded = this.characterController.computedGrounded();
    if (wasGrounded) {
      if (this.verticalVelocity < 0) {
        this.verticalVelocity = -0.5; // keep slight downward bias for ground contact
      }
      if (input.jump && input.allowJump) {
        this.verticalVelocity = WALKTHROUGH_DEFAULTS.jumpVelocity;
      }
    } else {
      this.verticalVelocity -= WALKTHROUGH_DEFAULTS.gravity * dt;
      this.verticalVelocity = Math.max(this.verticalVelocity, -24);
    }

    const desiredTranslation = {
      x: moveX * speed * dt,
      y: this.verticalVelocity * dt,
      z: moveZ * speed * dt,
    };

    this.characterController.computeColliderMovement(
      this.playerCollider,
      desiredTranslation
    );

    const corrected = this.characterController.computedMovement();
    const current = this.playerBody.translation();
    const nextPos = {
      x: current.x + corrected.x,
      y: current.y + corrected.y,
      z: current.z + corrected.z,
    };

    this.playerBody.setNextKinematicTranslation(nextPos);
    this.world.step();

    const finalPos = this.playerBody.translation();
    const grounded = this.characterController.computedGrounded();
    if (grounded && this.verticalVelocity < 0) {
      this.verticalVelocity = 0;
    }

    return {
      feetPosition: [finalPos.x, finalPos.y - this.centerOffsetY, finalPos.z],
      grounded,
      verticalVelocity: this.verticalVelocity,
    };
  }

  /**
   * Casts a ray from origin along unit dir and returns hit distance (m),
   * ignoring the player's own capsule collider. Used for reachability checks.
   */
  raycastDistance(origin: Vec3, dir: Vec3, maxDistance: number): number | null {
    const ray = new RAPIER.Ray(
      { x: origin[0], y: origin[1], z: origin[2] },
      { x: dir[0], y: dir[1], z: dir[2] }
    );
    const hit = this.world.castRay(
      ray,
      maxDistance,
      true,
      undefined,
      undefined,
      this.playerCollider
    );
    return hit ? hit.timeOfImpact : null;
  }

  dispose(): void {
    this.world.free();
  }
}
