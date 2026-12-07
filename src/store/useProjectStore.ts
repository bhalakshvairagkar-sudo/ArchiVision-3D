import { create } from 'zustand';
import type { AssetManifestEntry } from '@/assets/manifests/assetManifest';
import type { InteractionTarget } from '@/engine/interactions/interactionQuery';
import {
  findNavigationRoute,
  type NavigationStatus,
  type NavWaypoint,
} from '@/engine/navigation/roomNavigation';
import {
  detectContainingRoom,
  snapCoordinate,
} from '@/engine/placement/furniturePlacement';
import { WALKTHROUGH_DEFAULTS } from '@/engine/schema/defaults';
import { createSampleHouseProject } from '@/engine/schema/sampleHouse';
import type {
  LightingPreset,
  MaterialId,
  OpeningConfig,
  ProjectSchema,
  SelectableEntity,
  Vec3,
  ViewMode,
} from '@/engine/schema/types';
import { wallLength } from '@/engine/schema/validate';
import type { MeasurementUnit } from '@/utils/units';

const DRAFT_STORAGE_KEY = 'archivision3d_draft_v1';
const MAX_HISTORY = 25;

function loadDraftOrSample(): ProjectSchema {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ProjectSchema;
        if (parsed && Array.isArray(parsed.floors) && Array.isArray(parsed.walls)) {
          // Upgrade legacy v1 default sample house automatically to v2 architectural visuals
          if (parsed.id === 'proj-villa-meridian' && (parsed.version ?? 1) < 2) {
            return createSampleHouseProject();
          }
          return parsed;
        }
      }
    }
  } catch {
    // Ignore storage read errors and fall back to sample house
  }
  return createSampleHouseProject();
}

function persistDraft(project: ProjectSchema): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(project));
    }
  } catch {
    // Ignore storage quota / sandbox restrictions
  }
}

export interface WalkthroughSettings {
  walkSpeed: number;
  sprintSpeed: number;
  sensitivity: number;
  fov: number;
  eyeHeight: number;
  allowJump: boolean;
}

export interface WalkthroughTelemetry {
  isPointerLocked: boolean;
  isPaused: boolean;
  overlayDismissed: boolean;
  pointerLockSupported: boolean;
  currentFloorId: string;
  currentRoomName: string;
  playerFeetPos: Vec3;
  playerYaw: number;
  grounded: boolean;
  activeTarget: InteractionTarget | null;
  inspectedFurnitureId: string | null;
}

export interface RoomNavigationState {
  status: NavigationStatus;
  selectedRoomId: string | null;
  waypoints: NavWaypoint[];
  currentWaypointIndex: number;
  roomSequence: string[];
  autoOpenDoors: boolean;
  blockingDoorIds: string[];
  blockingDoorNames: string[];
  statusReason: string | null;
  estimatedDistance: number;
  minimapFloorId: string | null;
}

interface ProjectState {
  project: ProjectSchema;
  past: ProjectSchema[];
  future: ProjectSchema[];
  viewMode: ViewMode;
  activeFloorId: string | 'all';
  lightingPreset: LightingPreset;
  selected: SelectableEntity | null;
  cameraResetToken: number;
  playerResetToken: number;
  showColliders: boolean;
  snapGridSize: number;
  isDraggingFurniture: boolean;
  fpsEstimate: number;
  walkthroughSettings: WalkthroughSettings;
  walkthrough: WalkthroughTelemetry;
  navigation: RoomNavigationState;

  setViewMode: (mode: ViewMode) => void;
  setActiveFloorId: (floorId: string | 'all') => void;
  setLightingPreset: (preset: LightingPreset) => void;
  selectEntity: (selected: SelectableEntity | null) => void;
  setUnits: (units: MeasurementUnit) => void;
  setSnapGridSize: (size: number) => void;
  setDraggingFurniture: (dragging: boolean) => void;
  undo: () => void;
  redo: () => void;
  applyGeneratedProject: (generated: ProjectSchema) => void;
  toggleOpeningOpen: (openingId: string) => void;
  toggleRoomLight: (roomId: string) => void;
  updateRoomLighting: (
    roomId: string,
    patch: { lightOn?: boolean; lightIntensity?: number; lightColor?: string }
  ) => void;
  setAllRoomLights: (lightOn: boolean) => void;
  toggleFixture: (fixtureId: string) => void;
  toggleFurnitureActive: (furnitureId: string) => void;
  interactWithTarget: (target: InteractionTarget) => void;
  clearInspectedFurniture: () => void;
  updateWallMaterial: (wallId: string, material: MaterialId) => void;
  updateRoomFloorMaterial: (roomId: string, material: MaterialId) => void;
  updateRoomName: (roomId: string, name: string) => void;
  updateRoomWallsMaterial: (roomId: string, material: MaterialId, includeExterior?: boolean) => void;
  updateRoomDimensions: (roomId: string, width: number, depth: number) => void;
  addOpeningToWall: (wallId: string, kind: 'door' | 'window') => void;
  updateOpeningProps: (
    openingId: string,
    patch: Partial<Pick<OpeningConfig, 'offset' | 'width' | 'height' | 'sillHeight'>>
  ) => void;
  deleteOpening: (openingId: string) => void;
  updateFloorCeilingHeight: (floorId: string, ceilingHeight: number) => void;
  addFurnitureFromAsset: (asset: AssetManifestEntry, targetRoomId?: string) => void;
  duplicateFurniture: (furnitureId: string) => void;
  deleteFurniture: (furnitureId: string) => void;
  updateFurniturePosition: (furnitureId: string, position: Vec3, applySnap?: boolean) => void;
  updateFurnitureRotation: (furnitureId: string, rotationY: number) => void;
  updateFurnitureDimensions: (furnitureId: string, dimensions: Vec3) => void;
  updateFurnitureMaterial: (furnitureId: string, material: MaterialId) => void;
  updateFurnitureSecondaryMaterial: (furnitureId: string, material: MaterialId) => void;
  updatePlotDimensions: (width: number, length: number) => void;
  setShowColliders: (show: boolean) => void;
  setFpsEstimate: (fps: number) => void;
  triggerCameraReset: () => void;
  triggerPlayerReset: () => void;
  resetProject: () => void;
  updateWalkthroughSettings: (patch: Partial<WalkthroughSettings>) => void;
  setWalkthroughTelemetry: (patch: Partial<WalkthroughTelemetry>) => void;
  selectNavigationRoom: (roomId: string | null) => void;
  startNavigationToRoom: (roomId?: string) => void;
  advanceNavigationWaypoint: () => void;
  completeNavigation: () => void;
  cancelNavigation: () => void;
  setNavigationUnavailable: (reason: string, blockingDoorIds?: string[], blockingDoorNames?: string[]) => void;
  setAutoOpenDoors: (enabled: boolean) => void;
  setMinimapFloorId: (floorId: string | null) => void;
  openBlockingDoorsAndNavigate: () => void;
}

const initialProject = loadDraftOrSample();

function commitProjectChange(
  state: ProjectState,
  nextProject: ProjectSchema,
  recordHistory = true
): Partial<ProjectState> {
  const stamped = { ...nextProject, updatedAt: new Date().toISOString() };
  persistDraft(stamped);
  if (!recordHistory) {
    return { project: stamped };
  }
  const past = [...state.past, state.project].slice(-MAX_HISTORY);
  return {
    project: stamped,
    past,
    future: [],
  };
}

export const useProjectStore = create<ProjectState>((set) => ({
  project: initialProject,
  past: [],
  future: [],
  viewMode: '3d',
  activeFloorId: 'all',
  lightingPreset: 'twilight',
  selected: { kind: 'room', id: initialProject.rooms[0]?.id ?? 'room-living' },
  cameraResetToken: 0,
  playerResetToken: 0,
  showColliders: false,
  snapGridSize: 0.1,
  isDraggingFurniture: false,
  fpsEstimate: 60,
  walkthroughSettings: {
    walkSpeed: WALKTHROUGH_DEFAULTS.walkSpeed,
    sprintSpeed: WALKTHROUGH_DEFAULTS.sprintSpeed,
    sensitivity: WALKTHROUGH_DEFAULTS.mouseSensitivity,
    fov: WALKTHROUGH_DEFAULTS.fov,
    eyeHeight: WALKTHROUGH_DEFAULTS.eyeHeight,
    allowJump: WALKTHROUGH_DEFAULTS.allowJump,
  },
  walkthrough: {
    isPointerLocked: false,
    isPaused: false,
    overlayDismissed: false,
    pointerLockSupported: true,
    currentFloorId: 'floor-ground',
    currentRoomName: 'Exterior / Front Approach',
    playerFeetPos: [...initialProject.spawnPoint],
    playerYaw: initialProject.spawnYaw,
    grounded: true,
    activeTarget: null,
    inspectedFurnitureId: null,
  },
  navigation: {
    status: 'idle',
    selectedRoomId: initialProject.rooms[0]?.id ?? null,
    waypoints: [],
    currentWaypointIndex: 0,
    roomSequence: [],
    autoOpenDoors: true,
    blockingDoorIds: [],
    blockingDoorNames: [],
    statusReason: null,
    estimatedDistance: 0,
    minimapFloorId: initialProject.floors[0]?.id ?? null,
  },

  setViewMode: (viewMode) =>
    set((state) => ({
      viewMode,
      walkthrough:
        viewMode === 'walkthrough'
          ? {
              ...state.walkthrough,
              isPaused: false,
              overlayDismissed:
                state.navigation.status === 'navigating'
                  ? true
                  : false,
              pointerLockSupported: true,
              activeTarget: null,
              inspectedFurnitureId: null,
            }
          : {
              ...state.walkthrough,
              isPointerLocked: false,
              isPaused: false,
              overlayDismissed: false,
              activeTarget: null,
              inspectedFurnitureId: null,
            },
      navigation:
        viewMode !== 'walkthrough' && state.navigation.status === 'navigating'
          ? {
              ...state.navigation,
              status: 'navigation-cancelled',
              statusReason: 'Exited walkthrough mode.',
            }
          : state.navigation,
    })),

  setActiveFloorId: (activeFloorId) => set({ activeFloorId }),
  setLightingPreset: (lightingPreset) => set({ lightingPreset }),
  selectEntity: (selected) => set({ selected }),

  setUnits: (units) =>
    set((state) => commitProjectChange(state, { ...state.project, units }, false)),

  setSnapGridSize: (snapGridSize) => set({ snapGridSize }),
  setDraggingFurniture: (isDraggingFurniture) => set({ isDraggingFurniture }),

  undo: () =>
    set((state) => {
      if (state.past.length === 0) return state;
      const previous = state.past[state.past.length - 1];
      const nextPast = state.past.slice(0, -1);
      const nextFuture = [state.project, ...state.future].slice(0, MAX_HISTORY);
      persistDraft(previous);
      return {
        project: previous,
        past: nextPast,
        future: nextFuture,
      };
    }),

  redo: () =>
    set((state) => {
      if (state.future.length === 0) return state;
      const next = state.future[0];
      const nextFuture = state.future.slice(1);
      const nextPast = [...state.past, state.project].slice(-MAX_HISTORY);
      persistDraft(next);
      return {
        project: next,
        past: nextPast,
        future: nextFuture,
      };
    }),

  applyGeneratedProject: (generated) =>
    set((state) => ({
      ...commitProjectChange(state, generated, true),
      activeFloorId: 'all',
      selected: {
        kind: 'room',
        id: generated.rooms[0]?.id ?? generated.id,
      },
      cameraResetToken: state.cameraResetToken + 1,
      playerResetToken: state.playerResetToken + 1,
      walkthrough: {
        ...state.walkthrough,
        playerFeetPos: [...generated.spawnPoint],
        playerYaw: generated.spawnYaw,
        currentFloorId: 'floor-ground',
        currentRoomName: 'Exterior / Front Approach',
        activeTarget: null,
        inspectedFurnitureId: null,
      },
      navigation: {
        ...state.navigation,
        status: 'idle',
        selectedRoomId: generated.rooms[0]?.id ?? null,
        waypoints: [],
        currentWaypointIndex: 0,
        roomSequence: [],
        blockingDoorIds: [],
        blockingDoorNames: [],
        statusReason: null,
        estimatedDistance: 0,
        minimapFloorId: generated.floors[0]?.id ?? null,
      },
    })),

  toggleOpeningOpen: (openingId) =>
    set((state) =>
      commitProjectChange(
        state,
        {
          ...state.project,
          openings: state.project.openings.map((o) =>
            o.id === openingId ? { ...o, isOpen: !o.isOpen } : o
          ),
        },
        false
      )
    ),

  toggleRoomLight: (roomId) =>
    set((state) => {
      const targetRoom = state.project.rooms.find((r) => r.id === roomId);
      const nextLightOn = targetRoom ? !targetRoom.lightOn : true;
      return commitProjectChange(
        state,
        {
          ...state.project,
          rooms: state.project.rooms.map((r) =>
            r.id === roomId ? { ...r, lightOn: nextLightOn } : r
          ),
          fixtures: state.project.fixtures.map((fx) =>
            fx.kind === 'light-switch' && fx.targetRoomId === roomId
              ? { ...fx, isOn: nextLightOn }
              : fx
          ),
        },
        false
      );
    }),

  updateRoomLighting: (roomId, patch) =>
    set((state) =>
      commitProjectChange(
        state,
        {
          ...state.project,
          rooms: state.project.rooms.map((r) =>
            r.id === roomId ? { ...r, ...patch } : r
          ),
          fixtures:
            patch.lightOn !== undefined
              ? state.project.fixtures.map((fx) =>
                  fx.kind === 'light-switch' && fx.targetRoomId === roomId
                    ? { ...fx, isOn: patch.lightOn! }
                    : fx
                )
              : state.project.fixtures,
        },
        false
      )
    ),

  setAllRoomLights: (lightOn) =>
    set((state) =>
      commitProjectChange(
        state,
        {
          ...state.project,
          rooms: state.project.rooms.map((r) =>
            r.category === 'balcony' || r.category === 'terrace'
              ? r
              : { ...r, lightOn }
          ),
          fixtures: state.project.fixtures.map((fx) =>
            fx.kind === 'light-switch' ? { ...fx, isOn: lightOn } : fx
          ),
        },
        false
      )
    ),

  toggleFixture: (fixtureId) =>
    set((state) => {
      const target = state.project.fixtures.find((f) => f.id === fixtureId);
      if (!target) return state;
      const nextOn = !target.isOn;
      return commitProjectChange(
        state,
        {
          ...state.project,
          fixtures: state.project.fixtures.map((f) =>
            f.id === fixtureId ? { ...f, isOn: nextOn } : f
          ),
          rooms:
            target.kind === 'light-switch' && target.targetRoomId
              ? state.project.rooms.map((r) =>
                  r.id === target.targetRoomId ? { ...r, lightOn: nextOn } : r
                )
              : state.project.rooms,
        },
        false
      );
    }),

  toggleFurnitureActive: (furnitureId) =>
    set((state) =>
      commitProjectChange(
        state,
        {
          ...state.project,
          furniture: state.project.furniture.map((f) =>
            f.id === furnitureId ? { ...f, isActive: !f.isActive } : f
          ),
        },
        false
      )
    ),

  interactWithTarget: (target) => {
    const store = useProjectStore.getState();
    if (target.actionType === 'door' || target.actionType === 'window') {
      store.toggleOpeningOpen(target.id);
    } else if (
      target.actionType === 'light-switch' ||
      target.actionType === 'curtain' ||
      target.actionType === 'ceiling-fan'
    ) {
      store.toggleFixture(target.id);
    } else if (target.actionType === 'appliance') {
      store.toggleFurnitureActive(target.id);
    } else if (target.actionType === 'inspect') {
      set((state) => ({
        walkthrough: {
          ...state.walkthrough,
          inspectedFurnitureId:
            state.walkthrough.inspectedFurnitureId === target.id
              ? null
              : target.id,
        },
      }));
    }
  },

  clearInspectedFurniture: () =>
    set((state) => ({
      walkthrough: { ...state.walkthrough, inspectedFurnitureId: null },
    })),

  updateWallMaterial: (wallId, material) =>
    set((state) =>
      commitProjectChange(state, {
        ...state.project,
        walls: state.project.walls.map((w) =>
          w.id === wallId ? { ...w, material } : w
        ),
      })
    ),

  updateRoomFloorMaterial: (roomId, floorMaterial) =>
    set((state) =>
      commitProjectChange(state, {
        ...state.project,
        rooms: state.project.rooms.map((r) =>
          r.id === roomId ? { ...r, floorMaterial } : r
        ),
      })
    ),

  updateRoomName: (roomId, name) =>
    set((state) => {
      const trimmed = name.trim();
      if (!trimmed) return state;
      return commitProjectChange(state, {
        ...state.project,
        rooms: state.project.rooms.map((r) =>
          r.id === roomId ? { ...r, name: trimmed } : r
        ),
      });
    }),

  updateRoomWallsMaterial: (roomId, material, includeExterior = false) =>
    set((state) => {
      const room = state.project.rooms.find((r) => r.id === roomId);
      if (!room) return state;
      const tol = 0.28;
      const rMinX = room.bounds.x - tol;
      const rMaxX = room.bounds.x + room.bounds.width + tol;
      const rMinZ = room.bounds.z - tol;
      const rMaxZ = room.bounds.z + room.bounds.depth + tol;

      return commitProjectChange(state, {
        ...state.project,
        walls: state.project.walls.map((w) => {
          if (w.floorId !== room.floorId) return w;
          if (!includeExterior && w.isExterior) return w;
          const wMinX = Math.min(w.start[0], w.end[0]);
          const wMaxX = Math.max(w.start[0], w.end[0]);
          const wMinZ = Math.min(w.start[1], w.end[1]);
          const wMaxZ = Math.max(w.start[1], w.end[1]);
          const overlaps =
            wMaxX >= rMinX && wMinX <= rMaxX && wMaxZ >= rMinZ && wMinZ <= rMaxZ;
          return overlaps ? { ...w, material } : w;
        }),
      });
    }),

  updateRoomDimensions: (roomId, width, depth) =>
    set((state) => {
      const clampedW = Math.max(1.5, Math.min(20, width));
      const clampedD = Math.max(1.5, Math.min(20, depth));
      return commitProjectChange(state, {
        ...state.project,
        rooms: state.project.rooms.map((r) =>
          r.id === roomId
            ? {
                ...r,
                bounds: { ...r.bounds, width: clampedW, depth: clampedD },
              }
            : r
        ),
      });
    }),

  addOpeningToWall: (wallId, kind) =>
    set((state) => {
      const wall = state.project.walls.find((w) => w.id === wallId);
      if (!wall) return state;
      const len = wallLength(wall);
      const width = kind === 'door' ? 0.9 : Math.min(1.4, Math.max(0.7, len * 0.35));
      const height = kind === 'door' ? Math.min(2.1, wall.height - 0.15) : Math.min(1.3, wall.height - 1.0);
      const sillHeight = kind === 'door' ? 0 : 0.85;
      if (len < width + 0.3 || height <= 0.3) return state;

      // Pick first non-overlapping spot along wall
      const existing = state.project.openings
        .filter((o) => o.wallId === wallId)
        .sort((a, b) => a.offset - b.offset);
      let candidate = len / 2;
      const stepSpots = [len / 2, len * 0.28, len * 0.72, width / 2 + 0.25, len - width / 2 - 0.25];
      for (const spot of stepSpots) {
        const clamped = Math.max(width / 2 + 0.15, Math.min(len - width / 2 - 0.15, spot));
        const overlaps = existing.some(
          (o) => Math.abs(o.offset - clamped) < (o.width + width) / 2 + 0.15
        );
        if (!overlaps) {
          candidate = clamped;
          break;
        }
      }

      const newOpening: OpeningConfig = {
        id: `open-${Date.now().toString(36)}`,
        name: kind === 'door' ? 'Added Door' : 'Added Window',
        wallId,
        kind,
        offset: Number(candidate.toFixed(2)),
        width: Number(width.toFixed(2)),
        height: Number(height.toFixed(2)),
        sillHeight,
        isOpen: kind === 'door',
        openAngleDeg: 85,
        hingeSide: 'left',
      };

      return {
        ...commitProjectChange(state, {
          ...state.project,
          openings: [...state.project.openings, newOpening],
        }),
        selected: { kind: 'opening', id: newOpening.id },
      };
    }),

  updateOpeningProps: (openingId, patch) =>
    set((state) => {
      const target = state.project.openings.find((o) => o.id === openingId);
      if (!target) return state;
      const wall = state.project.walls.find((w) => w.id === target.wallId);
      const len = wall ? wallLength(wall) : 10;
      const maxH = wall ? wall.height : 3.0;

      const width = Math.max(0.5, Math.min(len - 0.2, patch.width ?? target.width));
      const sillHeight = Math.max(0, Math.min(maxH - 0.5, patch.sillHeight ?? target.sillHeight));
      const height = Math.max(0.4, Math.min(maxH - sillHeight - 0.05, patch.height ?? target.height));
      const offset = Math.max(
        width / 2 + 0.1,
        Math.min(len - width / 2 - 0.1, patch.offset ?? target.offset)
      );

      return commitProjectChange(state, {
        ...state.project,
        openings: state.project.openings.map((o) =>
          o.id === openingId
            ? { ...o, offset, width, height, sillHeight }
            : o
        ),
      });
    }),

  deleteOpening: (openingId) =>
    set((state) => ({
      ...commitProjectChange(state, {
        ...state.project,
        openings: state.project.openings.filter((o) => o.id !== openingId),
      }),
      selected: { kind: 'project', id: state.project.id },
    })),

  updateFloorCeilingHeight: (floorId, ceilingHeight) =>
    set((state) => {
      const clampedH = Math.max(2.4, Math.min(4.6, ceilingHeight));
      const sorted = [...state.project.floors].sort(
        (a, b) => a.levelIndex - b.levelIndex
      );
      const updatedFloors = sorted.map((f) =>
        f.id === floorId ? { ...f, ceilingHeight: clampedH } : f
      );
      // Recompute upper floor elevations cumulatively
      for (let i = 1; i < updatedFloors.length; i++) {
        const prev = updatedFloors[i - 1];
        updatedFloors[i] = {
          ...updatedFloors[i],
          elevation: Number(
            (prev.elevation + prev.ceilingHeight + updatedFloors[i].slabThickness).toFixed(3)
          ),
        };
      }
      const floorElevMap = new Map(updatedFloors.map((f) => [f.id, f.elevation]));

      return commitProjectChange(state, {
        ...state.project,
        floors: updatedFloors,
        walls: state.project.walls.map((w) =>
          w.floorId === floorId && w.height > 1.3 ? { ...w, height: clampedH } : w
        ),
        stairs: state.project.stairs.map((st) => {
          const fromE = floorElevMap.get(st.fromFloorId);
          const toE = floorElevMap.get(st.toFloorId);
          if (fromE === undefined || toE === undefined) return st;
          return { ...st, totalRise: Number((toE - fromE).toFixed(3)) };
        }),
      });
    }),

  addFurnitureFromAsset: (asset, targetRoomId) =>
    set((state) => {
      const rooms = state.project.rooms;
      const room =
        (targetRoomId ? rooms.find((r) => r.id === targetRoomId) : undefined) ??
        (state.selected?.kind === 'room'
          ? rooms.find((r) => r.id === state.selected?.id)
          : undefined) ??
        (state.activeFloorId !== 'all'
          ? rooms.find((r) => r.floorId === state.activeFloorId)
          : undefined) ??
        rooms[0];

      if (!room) return state;

      const cx = snapCoordinate(
        room.bounds.x + room.bounds.width * 0.5,
        state.snapGridSize
      );
      const cz = snapCoordinate(
        room.bounds.z + room.bounds.depth * 0.5,
        state.snapGridSize
      );
      const newId = `furn-${Date.now().toString(36)}-${Math.floor(Math.random() * 100)}`;

      const newItem = {
        id: newId,
        name: asset.name,
        floorId: room.floorId,
        roomId: room.id,
        kind: asset.kind,
        position: [cx, 0, cz] as Vec3,
        rotationY: 0,
        dimensions: [...asset.defaultDimensions] as Vec3,
        primaryMaterial: asset.defaultPrimaryMaterial,
        secondaryMaterial: asset.defaultSecondaryMaterial,
        collidable: asset.collidable,
        interactive: asset.interactive,
        isActive: asset.interactive ? true : undefined,
      };

      return {
        ...commitProjectChange(state, {
          ...state.project,
          furniture: [...state.project.furniture, newItem],
        }),
        selected: { kind: 'furniture', id: newId },
      };
    }),

  duplicateFurniture: (furnitureId) =>
    set((state) => {
      const source = state.project.furniture.find((f) => f.id === furnitureId);
      if (!source) return state;
      const newId = `furn-dup-${Date.now().toString(36)}`;
      const offsetX = snapCoordinate(source.position[0] + 0.6, state.snapGridSize);
      const copy = {
        ...source,
        id: newId,
        name: `${source.name} (Copy)`,
        position: [offsetX, source.position[1], source.position[2]] as Vec3,
        dimensions: [...source.dimensions] as Vec3,
      };
      return {
        ...commitProjectChange(state, {
          ...state.project,
          furniture: [...state.project.furniture, copy],
        }),
        selected: { kind: 'furniture', id: newId },
      };
    }),

  deleteFurniture: (furnitureId) =>
    set((state) => ({
      ...commitProjectChange(state, {
        ...state.project,
        furniture: state.project.furniture.filter((f) => f.id !== furnitureId),
      }),
      selected:
        state.selected?.kind === 'furniture' && state.selected.id === furnitureId
          ? { kind: 'project', id: state.project.id }
          : state.selected,
    })),

  updateFurniturePosition: (furnitureId, position, applySnap = false) =>
    set((state) => {
      const step = applySnap ? state.snapGridSize : 0;
      const snappedPos: Vec3 = [
        Number(snapCoordinate(position[0], step).toFixed(3)),
        Number(Math.max(0, position[1]).toFixed(3)),
        Number(snapCoordinate(position[2], step).toFixed(3)),
      ];
      return commitProjectChange(state, {
        ...state.project,
        furniture: state.project.furniture.map((f) => {
          if (f.id !== furnitureId) return f;
          const updated = { ...f, position: snappedPos };
          const containing = detectContainingRoom(updated, state.project.rooms);
          return containing ? { ...updated, roomId: containing.id } : updated;
        }),
      });
    }),

  updateFurnitureRotation: (furnitureId, rotationY) =>
    set((state) =>
      commitProjectChange(state, {
        ...state.project,
        furniture: state.project.furniture.map((f) =>
          f.id === furnitureId ? { ...f, rotationY } : f
        ),
      })
    ),

  updateFurnitureDimensions: (furnitureId, dimensions) =>
    set((state) =>
      commitProjectChange(state, {
        ...state.project,
        furniture: state.project.furniture.map((f) =>
          f.id === furnitureId
            ? {
                ...f,
                dimensions: [
                  Number(Math.max(0.2, Math.min(6.0, dimensions[0])).toFixed(2)),
                  Number(Math.max(0.02, Math.min(3.5, dimensions[1])).toFixed(2)),
                  Number(Math.max(0.2, Math.min(6.0, dimensions[2])).toFixed(2)),
                ],
              }
            : f
        ),
      })
    ),

  updateFurnitureMaterial: (furnitureId, primaryMaterial) =>
    set((state) =>
      commitProjectChange(state, {
        ...state.project,
        furniture: state.project.furniture.map((f) =>
          f.id === furnitureId ? { ...f, primaryMaterial } : f
        ),
      })
    ),

  updateFurnitureSecondaryMaterial: (furnitureId, secondaryMaterial) =>
    set((state) =>
      commitProjectChange(state, {
        ...state.project,
        furniture: state.project.furniture.map((f) =>
          f.id === furnitureId ? { ...f, secondaryMaterial } : f
        ),
      })
    ),

  updatePlotDimensions: (width, length) =>
    set((state) =>
      commitProjectChange(state, {
        ...state.project,
        plot: {
          ...state.project.plot,
          width: Math.max(10, Math.min(60, width)),
          length: Math.max(10, Math.min(60, length)),
        },
      })
    ),

  setShowColliders: (showColliders) => set({ showColliders }),
  setFpsEstimate: (fpsEstimate) => set({ fpsEstimate }),
  triggerCameraReset: () =>
    set((state) => ({ cameraResetToken: state.cameraResetToken + 1 })),

  triggerPlayerReset: () =>
    set((state) => ({
      playerResetToken: state.playerResetToken + 1,
      walkthrough: {
        ...state.walkthrough,
        playerFeetPos: [...state.project.spawnPoint],
        playerYaw: state.project.spawnYaw,
        currentFloorId: 'floor-ground',
        currentRoomName: 'Exterior / Front Approach',
      },
    })),

  resetProject: () => {
    const fresh = createSampleHouseProject();
    persistDraft(fresh);
    set((state) => ({
      project: fresh,
      past: [],
      future: [],
      activeFloorId: 'all',
      selected: { kind: 'room', id: 'room-living' },
      playerResetToken: state.playerResetToken + 1,
      cameraResetToken: state.cameraResetToken + 1,
    }));
  },

  updateWalkthroughSettings: (patch) =>
    set((state) => ({
      walkthroughSettings: { ...state.walkthroughSettings, ...patch },
    })),

  setWalkthroughTelemetry: (patch) =>
    set((state) => ({
      walkthrough: { ...state.walkthrough, ...patch },
    })),

  selectNavigationRoom: (roomId) =>
    set((state) => {
      if (!roomId) {
        return {
          navigation: {
            ...state.navigation,
            status: 'idle',
            selectedRoomId: null,
            waypoints: [],
            currentWaypointIndex: 0,
            roomSequence: [],
            blockingDoorIds: [],
            blockingDoorNames: [],
            statusReason: null,
            estimatedDistance: 0,
          },
        };
      }

      const route = findNavigationRoute(
        state.walkthrough.playerFeetPos,
        roomId,
        state.project,
        { autoOpenDoors: state.navigation.autoOpenDoors }
      );
      const room = state.project.rooms.find((r) => r.id === roomId);
      return {
        selected: { kind: 'room', id: roomId },
        navigation: {
          ...state.navigation,
          status: route.reachable ? 'destination-selected' : 'route-unavailable',
          selectedRoomId: roomId,
          waypoints: route.waypoints,
          currentWaypointIndex: 0,
          roomSequence: route.roomSequence,
          blockingDoorIds: route.blockingDoorIds,
          blockingDoorNames: route.blockingDoorNames,
          statusReason: route.reachable ? null : route.reason ?? 'Route unavailable.',
          estimatedDistance: route.estimatedDistance,
          minimapFloorId: room?.floorId ?? state.navigation.minimapFloorId,
        },
      };
    }),

  startNavigationToRoom: (roomIdArg) => {
    const state = useProjectStore.getState();
    const targetRoomId = roomIdArg ?? state.navigation.selectedRoomId;
    if (!targetRoomId) return;

    set({
      navigation: {
        ...state.navigation,
        status: 'route-calculating',
        selectedRoomId: targetRoomId,
        statusReason: null,
      },
    });

    const route = findNavigationRoute(
      state.walkthrough.playerFeetPos,
      targetRoomId,
      state.project,
      { autoOpenDoors: state.navigation.autoOpenDoors }
    );

    if (!route.reachable) {
      set((cur) => ({
        navigation: {
          ...cur.navigation,
          status: 'route-unavailable',
          waypoints: [],
          currentWaypointIndex: 0,
          roomSequence: route.roomSequence,
          blockingDoorIds: route.blockingDoorIds,
          blockingDoorNames: route.blockingDoorNames,
          statusReason: route.reason ?? 'Destination is not reachable.',
          estimatedDistance: 0,
        },
      }));
      return;
    }

    set((cur) => ({
      viewMode: 'walkthrough',
      walkthrough: {
        ...cur.walkthrough,
        isPaused: false,
        overlayDismissed: true,
      },
      navigation: {
        ...cur.navigation,
        status: 'navigating',
        selectedRoomId: targetRoomId,
        waypoints: route.waypoints,
        currentWaypointIndex: 0,
        roomSequence: route.roomSequence,
        blockingDoorIds: route.blockingDoorIds,
        blockingDoorNames: route.blockingDoorNames,
        statusReason: null,
        estimatedDistance: route.estimatedDistance,
      },
    }));
  },

  advanceNavigationWaypoint: () =>
    set((state) => ({
      navigation: {
        ...state.navigation,
        currentWaypointIndex: state.navigation.currentWaypointIndex + 1,
      },
    })),

  completeNavigation: () =>
    set((state) => {
      const room = state.project.rooms.find(
        (r) => r.id === state.navigation.selectedRoomId
      );
      return {
        navigation: {
          ...state.navigation,
          status: 'destination-reached',
          statusReason: room ? `Arrived at ${room.name}` : 'Destination reached.',
        },
      };
    }),

  cancelNavigation: () =>
    set((state) => ({
      navigation: {
        ...state.navigation,
        status: 'navigation-cancelled',
        statusReason: 'Navigation cancelled — manual controls active.',
      },
    })),

  setNavigationUnavailable: (reason, blockingDoorIds = [], blockingDoorNames = []) =>
    set((state) => ({
      navigation: {
        ...state.navigation,
        status: 'route-unavailable',
        blockingDoorIds,
        blockingDoorNames,
        statusReason: reason,
      },
    })),

  setAutoOpenDoors: (autoOpenDoors) =>
    set((state) => ({
      navigation: { ...state.navigation, autoOpenDoors },
    })),

  setMinimapFloorId: (minimapFloorId) =>
    set((state) => ({
      navigation: { ...state.navigation, minimapFloorId },
    })),

  openBlockingDoorsAndNavigate: () => {
    const state = useProjectStore.getState();
    const ids = new Set(state.navigation.blockingDoorIds);
    if (ids.size > 0) {
      set((cur) => ({
        ...commitProjectChange(
          cur,
          {
            ...cur.project,
            openings: cur.project.openings.map((o) =>
              ids.has(o.id) ? { ...o, isOpen: true } : o
            ),
          },
          false
        ),
      }));
    }
    useProjectStore.getState().startNavigationToRoom();
  },
}));
