import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { GeneratedHouseGeometry } from '@/engine/geometry/types';
import { findBestInteractionTarget } from '@/engine/interactions/interactionQuery';
import { ensureRapierInit, HousePhysicsWorld } from '@/engine/physics/rapierWorld';
import type { ProjectSchema, Vec3 } from '@/engine/schema/types';
import { useProjectStore } from '@/store/useProjectStore';

interface WalkthroughControllerProps {
  project: ProjectSchema;
  geometry: GeneratedHouseGeometry;
}

export function WalkthroughController({
  project,
  geometry,
}: WalkthroughControllerProps) {
  const { camera, gl } = useThree();
  const viewMode = useProjectStore((s) => s.viewMode);
  const settings = useProjectStore((s) => s.walkthroughSettings);
  const playerResetToken = useProjectStore((s) => s.playerResetToken);
  const setTelemetry = useProjectStore((s) => s.setWalkthroughTelemetry);

  const physicsRef = useRef<HousePhysicsWorld | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const yawRef = useRef<number>(project.spawnYaw);
  const pitchRef = useRef<number>(0);
  const isDraggingRef = useRef(false);
  const lastDragRef = useRef<{ x: number; y: number } | null>(null);
  const telemetryClockRef = useRef(0);
  const lookDirVecRef = useRef(new THREE.Vector3());
  const navStuckRef = useRef<{
    bestDist: number;
    elapsed: number;
    wpIndex: number;
    slideSign: number;
  }>({
    bestDist: Infinity,
    elapsed: 0,
    wpIndex: -1,
    slideSign: 1,
  });

  // Initialize Rapier world once
  useEffect(() => {
    let mounted = true;
    let worldInstance: HousePhysicsWorld | null = null;

    ensureRapierInit().then(() => {
      if (!mounted) return;
      worldInstance = new HousePhysicsWorld(project.spawnPoint);
      worldInstance.rebuildStaticColliders(geometry, project);
      physicsRef.current = worldInstance;
    });

    return () => {
      mounted = false;
      if (worldInstance) {
        worldInstance.dispose();
      }
      physicsRef.current = null;
    };
    // Initialize once on mount; collider updates handled below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Rebuild static colliders whenever house geometry or furniture transforms change
  useEffect(() => {
    if (!physicsRef.current) return;
    physicsRef.current.rebuildStaticColliders(geometry, project);
  }, [geometry, project]);

  // Reset player position to spawn point when requested
  useEffect(() => {
    if (!physicsRef.current) return;
    physicsRef.current.teleportFeet(project.spawnPoint);
    yawRef.current = project.spawnYaw;
    pitchRef.current = 0;
  }, [playerResetToken, project.spawnPoint, project.spawnYaw]);

  // Keyboard, mouse look & pointer lock lifecycle
  useEffect(() => {
    if (viewMode !== 'walkthrough') {
      if (document.pointerLockElement === gl.domElement) {
        document.exitPointerLock();
      }
      keysRef.current.clear();
      return;
    }

    // Place camera immediately at current physics feet position
    const phys = physicsRef.current;
    if (phys) {
      const pos = phys.playerBody.translation();
      const feetY = pos.y - phys.centerOffsetY;
      camera.position.set(pos.x, feetY + settings.eyeHeight, pos.z);
    } else {
      camera.position.set(
        project.spawnPoint[0],
        project.spawnPoint[1] + settings.eyeHeight,
        project.spawnPoint[2]
      );
    }

    const isTypingInForm = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingInForm(e.target)) return;
      if (e.code === 'KeyR') {
        useProjectStore.getState().triggerPlayerReset();
        return;
      }
      if (e.code === 'KeyE' && !e.repeat) {
        const state = useProjectStore.getState();
        const target = state.walkthrough.activeTarget;
        if (target) {
          state.interactWithTarget(target);
        }
        return;
      }
      keysRef.current.add(e.code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };

    const onBlur = () => {
      keysRef.current.clear();
    };

    const onMouseMove = (e: MouseEvent) => {
      const locked = document.pointerLockElement === gl.domElement;
      if (locked) {
        yawRef.current -= e.movementX * settings.sensitivity;
        pitchRef.current -= e.movementY * settings.sensitivity;
      } else if (isDraggingRef.current && lastDragRef.current) {
        const dx = e.clientX - lastDragRef.current.x;
        const dy = e.clientY - lastDragRef.current.y;
        lastDragRef.current = { x: e.clientX, y: e.clientY };
        yawRef.current -= dx * settings.sensitivity * 1.4;
        pitchRef.current -= dy * settings.sensitivity * 1.4;
      } else {
        return;
      }
      const maxPitch = (82 * Math.PI) / 180;
      pitchRef.current = Math.max(-maxPitch, Math.min(maxPitch, pitchRef.current));
    };

    const requestLockSafely = () => {
      if (document.pointerLockElement === gl.domElement) return;
      try {
        const result = gl.domElement.requestPointerLock?.() as
          | Promise<void>
          | undefined;
        if (result && typeof result.catch === 'function') {
          result.catch(() => {
            setTelemetry({
              isPointerLocked: false,
              isPaused: false,
              overlayDismissed: true,
              pointerLockSupported: false,
            });
          });
        }
      } catch {
        setTelemetry({
          isPointerLocked: false,
          isPaused: false,
          overlayDismissed: true,
          pointerLockSupported: false,
        });
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.target !== gl.domElement) return;
      // When pointer-locked, left click also triggers the targeted interaction
      if (document.pointerLockElement === gl.domElement && e.button === 0) {
        const state = useProjectStore.getState();
        if (state.walkthrough.activeTarget) {
          state.interactWithTarget(state.walkthrough.activeTarget);
        }
        return;
      }
      isDraggingRef.current = true;
      lastDragRef.current = { x: e.clientX, y: e.clientY };
      setTelemetry({ overlayDismissed: true, isPaused: false });
      requestLockSafely();
    };

    const onPointerUp = () => {
      isDraggingRef.current = false;
      lastDragRef.current = null;
    };

    const onPointerLockChange = () => {
      const locked = document.pointerLockElement === gl.domElement;
      setTelemetry({
        isPointerLocked: locked,
        isPaused: !locked,
        overlayDismissed: locked ? true : useProjectStore.getState().walkthrough.overlayDismissed,
      });
    };

    const onPointerLockError = () => {
      setTelemetry({
        isPointerLocked: false,
        isPaused: false,
        overlayDismissed: true,
        pointerLockSupported: false,
      });
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    window.addEventListener('mousemove', onMouseMove);
    gl.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    document.addEventListener('pointerlockerror', onPointerLockError);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('mousemove', onMouseMove);
      gl.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      document.removeEventListener('pointerlockerror', onPointerLockError);
      keysRef.current.clear();
    };
  }, [viewMode, gl.domElement, camera, settings.eyeHeight, settings.sensitivity, project.spawnPoint, setTelemetry]);

  useFrame((_, delta) => {
    if (viewMode !== 'walkthrough') return;
    const phys = physicsRef.current;
    if (!phys) return;

    const store = useProjectStore.getState();
    const nav = store.navigation;
    const keys = keysRef.current;
    const manualForward =
      (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) -
      (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    const manualRight =
      (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) -
      (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    const manualJump = keys.has('Space');

    let forward = manualForward;
    let right = manualRight;
    let sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
    let jump = manualJump;

    // Intelligent navigation steering through Rapier physics (never bypasses walls)
    if (nav.status === 'navigating') {
      if (manualForward !== 0 || manualRight !== 0 || manualJump) {
        // User pressed manual controls -> cancel autopilot seamlessly
        store.cancelNavigation();
      } else {
        const curPos = phys.playerBody.translation();
        const feetX = curPos.x;
        const feetY = curPos.y - phys.centerOffsetY;
        const feetZ = curPos.z;

        const wp = nav.waypoints[nav.currentWaypointIndex];
        if (!wp) {
          store.completeNavigation();
        } else {
          const dx = wp.position[0] - feetX;
          const dy = wp.position[1] - feetY;
          const dz = wp.position[2] - feetZ;
          const horizDist = Math.hypot(dx, dz);

          // Check door state along route when approaching doorway threshold
          if (wp.openingId && horizDist < 1.95) {
            const opening = project.openings.find((o) => o.id === wp.openingId);
            if (opening && opening.kind === 'door' && !opening.isOpen) {
              if (nav.autoOpenDoors) {
                store.toggleOpeningOpen(opening.id);
              } else {
                store.setNavigationUnavailable(
                  `Blocked at closed door: ${opening.name}`,
                  [opening.id],
                  [opening.name]
                );
              }
            }
          }

          const arrivalRadius =
            wp.kind === 'destination'
              ? 0.38
              : wp.kind === 'door-threshold'
              ? 0.34
              : 0.42;
          if (horizDist <= arrivalRadius && Math.abs(dy) <= 0.75) {
            if (nav.currentWaypointIndex >= nav.waypoints.length - 1) {
              store.completeNavigation();
            } else {
              store.advanceNavigationWaypoint();
            }
          } else {
            // Smooth natural yaw rotation toward next waypoint (camera forward at yaw=0 is -Z)
            const desiredYaw = Math.atan2(-dx, -dz);
            const diff = Math.atan2(
              Math.sin(desiredYaw - yawRef.current),
              Math.cos(desiredYaw - yawRef.current)
            );
            const maxTurn = Math.min(1, delta * 8.5);
            yawRef.current += diff * maxTurn;

            // Gentle natural pitch leveling (slightly pitched along stairs)
            const targetPitch =
              wp.kind === 'stair-climb'
                ? Math.max(-0.22, Math.min(0.22, Math.atan2(dy, Math.max(0.5, horizDist)) * 0.45))
                : 0;
            pitchRef.current = THREE.MathUtils.lerp(
              pitchRef.current,
              targetPitch,
              Math.min(1, delta * 3.5)
            );

            // Turn in place before walking forward so the capsule enters doorways squarely without grazing jambs
            forward = Math.abs(diff) < 0.55 ? 1 : 0;
            right = 0;
            sprint = false;
            jump = false;

            // Anti-stuck progress monitor toward current waypoint
            const tracker = navStuckRef.current;
            if (tracker.wpIndex !== nav.currentWaypointIndex) {
              tracker.wpIndex = nav.currentWaypointIndex;
              tracker.bestDist = horizDist;
              tracker.elapsed = 0;
              // Pick initial slide direction biased toward the next waypoint if available
              const nextWp = nav.waypoints[nav.currentWaypointIndex + 1];
              if (nextWp) {
                const fwdX = -Math.sin(yawRef.current);
                const fwdZ = -Math.cos(yawRef.current);
                const rightX = Math.cos(yawRef.current);
                const rightZ = -Math.sin(yawRef.current);
                const dotRight =
                  (nextWp.position[0] - feetX) * rightX +
                  (nextWp.position[2] - feetZ) * rightZ;
                const dotFwd =
                  (nextWp.position[0] - feetX) * fwdX +
                  (nextWp.position[2] - feetZ) * fwdZ;
                tracker.slideSign = dotRight >= 0 || dotFwd < 0 ? 1 : -1;
              }
            } else if (forward > 0) {
              if (horizDist < tracker.bestDist - 0.04) {
                tracker.bestDist = horizDist;
                tracker.elapsed = 0;
              } else {
                tracker.elapsed += delta;
                if (tracker.elapsed > 0.35) {
                  // Sidestep consistently around corner without jamming forward into the obstacle
                  right = tracker.slideSign * 0.85;
                  forward = 0.25;
                }
                if (tracker.elapsed > 1.8 && nav.currentWaypointIndex < nav.waypoints.length - 1) {
                  tracker.elapsed = 0;
                  tracker.bestDist = Infinity;
                  store.advanceNavigationWaypoint();
                }
              }
            }
          }
        }
      }
    }

    const step = phys.stepPlayer({
      moveForward: forward,
      moveRight: right,
      sprint,
      jump,
      yaw: yawRef.current,
      dt: delta,
      walkSpeed: settings.walkSpeed,
      sprintSpeed: settings.sprintSpeed,
      allowJump: settings.allowJump,
    });

    camera.position.set(
      step.feetPosition[0],
      step.feetPosition[1] + settings.eyeHeight,
      step.feetPosition[2]
    );
    camera.rotation.order = 'YXZ';
    camera.rotation.y = yawRef.current;
    camera.rotation.x = pitchRef.current;
    camera.rotation.z = 0;

    if (camera instanceof THREE.PerspectiveCamera && Math.abs(camera.fov - settings.fov) > 0.1) {
      camera.fov = settings.fov;
      camera.updateProjectionMatrix();
    }

    // Throttle HUD room/floor + interaction target detection to ~10 Hz
    telemetryClockRef.current += delta;
    if (telemetryClockRef.current >= 0.1) {
      telemetryClockRef.current = 0;
      const [px, py, pz] = step.feetPosition;

      const eyePos: Vec3 = [px, py + settings.eyeHeight, pz];
      camera.getWorldDirection(lookDirVecRef.current);
      const ld = lookDirVecRef.current;
      const activeTarget = findBestInteractionTarget(
        eyePos,
        [ld.x, ld.y, ld.z],
        project,
        (origin, dir, maxDist) => phys.raycastDistance(origin, dir, maxDist)
      );

      // Clear inspected furniture card if player walks away
      const inspectedId = useProjectStore.getState().walkthrough.inspectedFurnitureId;
      let nextInspectedId = inspectedId;
      if (inspectedId) {
        const item = project.furniture.find((f) => f.id === inspectedId);
        if (!item) {
          nextInspectedId = null;
        } else {
          const fl = project.floors.find((f) => f.id === item.floorId);
          const itemY = (fl?.elevation ?? 0) + item.position[1];
          const d = Math.hypot(
            item.position[0] - px,
            itemY - py,
            item.position[2] - pz
          );
          if (d > 3.2) {
            nextInspectedId = null;
          }
        }
      }

      // Determine floor by elevation
      const sortedFloors = [...project.floors].sort((a, b) => b.elevation - a.elevation);
      const matchedFloor =
        sortedFloors.find((f) => py >= f.elevation - 0.35) ?? project.floors[0];

      let roomName = 'Exterior / Grounds';
      if (matchedFloor) {
        const room = project.rooms.find(
          (r) =>
            r.floorId === matchedFloor.id &&
            px >= r.bounds.x &&
            px <= r.bounds.x + r.bounds.width &&
            pz >= r.bounds.z &&
            pz <= r.bounds.z + r.bounds.depth
        );
        if (room) {
          roomName = room.name;
        } else if (py > 0.25) {
          roomName = 'Staircase / Threshold';
        }
      }

      setTelemetry({
        currentFloorId: matchedFloor?.id ?? 'floor-ground',
        currentRoomName: roomName,
        playerFeetPos: step.feetPosition,
        playerYaw: yawRef.current,
        grounded: step.grounded,
        activeTarget,
        inspectedFurnitureId: nextInspectedId,
      });
    }
  });

  return null;
}
