import type { MaterialId, SelectableEntity, Vec3 } from '@/engine/schema/types';

export type GeometryRole =
  | 'wall'
  | 'slab'
  | 'foundation'
  | 'roof'
  | 'parapet'
  | 'stair-step'
  | 'stair-stringer'
  | 'handrail'
  | 'door-frame'
  | 'door-leaf'
  | 'window-frame'
  | 'window-glass'
  | 'exterior';

export interface BoxMeshSpec {
  id: string;
  entityId: string;
  entityKind: SelectableEntity['kind'];
  floorId?: string;
  center: Vec3;
  size: Vec3;
  rotationY: number;
  material: MaterialId;
  collidable: boolean;
  castShadow: boolean;
  receiveShadow: boolean;
  role: GeometryRole;
}

export interface DoorAssemblySpec {
  id: string;
  openingId: string;
  floorId: string;
  wallId: string;
  /** World-space position of the bottom-center of the doorway opening. */
  baseCenter: Vec3;
  /** World-space position of the bottom hinge axis. */
  hingePivot: Vec3;
  /** Wall yaw angle around Y axis (radians). */
  wallAngleY: number;
  width: number;
  height: number;
  innerWidth: number;
  innerHeight: number;
  hingeSign: -1 | 1;
  wallThickness: number;
  isOpen: boolean;
  openAngleDeg: number;
  hingeSide: 'left' | 'right';
  frameMaterial: MaterialId;
  leafMaterial: MaterialId;
  /** Precomputed frame + leaf boxes (including leaf collider when closed). */
  boxes: BoxMeshSpec[];
}

export interface WindowAssemblySpec {
  id: string;
  openingId: string;
  floorId: string;
  wallId: string;
  center: Vec3;
  wallAngleY: number;
  width: number;
  height: number;
  innerWidth: number;
  innerHeight: number;
  wallThickness: number;
  isOpen: boolean;
  frameMaterial: MaterialId;
  boxes: BoxMeshSpec[];
}

export interface GeneratedHouseGeometry {
  boxes: BoxMeshSpec[];
  doors: DoorAssemblySpec[];
  windows: WindowAssemblySpec[];
}
