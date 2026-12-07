import type { MeasurementUnit } from '@/utils/units';

export type Vec2 = [number, number];
export type Vec3 = [number, number, number];

export type LightingPreset = 'twilight' | 'day' | 'evening' | 'night';
export type ViewMode = '3d' | 'dollhouse' | 'walkthrough' | 'plan2d';

export type MaterialId =
  | 'stucco-warm'
  | 'stucco-slate'
  | 'concrete-white-frame'
  | 'brick-terracotta'
  | 'plaster-cream'
  | 'plaster-sage'
  | 'plaster-sand'
  | 'concrete-smooth'
  | 'concrete-paver'
  | 'paver-limestone'
  | 'wood-oak'
  | 'wood-walnut'
  | 'wood-herringbone'
  | 'wood-soffit-cedar'
  | 'wood-slats-dark'
  | 'tile-marble'
  | 'tile-ceramic'
  | 'tile-terrazzo'
  | 'marble-nero'
  | 'carpet-taupe'
  | 'grass-lawn'
  | 'hedge-foliage'
  | 'glass-clear'
  | 'metal-charcoal'
  | 'metal-brass'
  | 'fabric-linen'
  | 'fabric-charcoal';

export type RoomCategory =
  | 'living'
  | 'kitchen'
  | 'dining'
  | 'bedroom'
  | 'bathroom'
  | 'hallway'
  | 'study'
  | 'garage'
  | 'balcony'
  | 'terrace';

export interface OpeningConfig {
  id: string;
  name: string;
  wallId: string;
  kind: 'door' | 'window' | 'archway';
  /** Distance from wall start along wall direction to opening center (m). */
  offset: number;
  width: number;
  height: number;
  sillHeight: number;
  /** Whether a door or window is currently open (affects geometry & collision). */
  isOpen: boolean;
  /** Swing angle in degrees when open (for hinged doors). */
  openAngleDeg?: number;
  hingeSide?: 'left' | 'right';
  frameMaterial?: MaterialId;
  leafMaterial?: MaterialId;
}

export interface WallConfig {
  id: string;
  name: string;
  floorId: string;
  start: Vec2; // [x, z] in metres
  end: Vec2;   // [x, z] in metres
  thickness: number;
  height: number;
  isExterior: boolean;
  material: MaterialId;
  interiorMaterial?: MaterialId;
}

export interface RoomConfig {
  id: string;
  name: string;
  floorId: string;
  category: RoomCategory;
  /** Axis-aligned or polygonal footprint in floor coordinates [x, z] (m). */
  bounds: {
    x: number;
    z: number;
    width: number;
    depth: number;
  };
  floorMaterial: MaterialId;
  ceilingMaterial?: MaterialId;
  lightOn: boolean;
  lightIntensity?: number;
  lightColor?: string;
}

export interface SlabRect {
  id: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  thickness?: number;
  material?: MaterialId;
}

export interface StairConfig {
  id: string;
  name: string;
  fromFloorId: string;
  toFloorId: string;
  /** Start at bottom center-edge [x, z] in metres. */
  start: Vec2;
  /** Unit direction vector [dx, dz] of ascent. */
  direction: Vec2;
  width: number;
  totalRise: number;
  totalRun: number;
  stepCount: number;
  hasHandrails: boolean;
  treadMaterial: MaterialId;
  stringerMaterial: MaterialId;
}

export interface FurnitureItem {
  id: string;
  name: string;
  floorId: string;
  roomId: string;
  kind:
    | 'sofa'
    | 'armchair'
    | 'coffee-table'
    | 'tv-console'
    | 'rug'
    | 'dining-table'
    | 'chair'
    | 'kitchen-counter'
    | 'kitchen-island'
    | 'refrigerator'
    | 'bed'
    | 'nightstand'
    | 'wardrobe'
    | 'desk'
    | 'vanity'
    | 'toilet'
    | 'shower'
    | 'lamp'
    | 'plant-pot';
  /** Position in world metres [x, y_offset_above_floor, z]. */
  position: Vec3;
  /** Rotation around Y axis in radians. */
  rotationY: number;
  /** Bounding dimensions in metres [width, height, depth]. */
  dimensions: Vec3;
  primaryMaterial: MaterialId;
  secondaryMaterial?: MaterialId;
  collidable: boolean;
  interactive?: boolean;
  isActive?: boolean;
}

export interface InteractiveFixture {
  id: string;
  name: string;
  kind: 'light-switch' | 'ceiling-fan' | 'curtain';
  floorId: string;
  roomId: string;
  /** World-space anchor [x, y_offset_above_floor, z]. */
  position: Vec3;
  rotationY: number;
  /** Dimensions in metres [width, height, depth]. */
  dimensions: Vec3;
  isOn: boolean;
  /** Target roomId whose light this switch controls (for light-switch). */
  targetRoomId?: string;
  /** Optional linked openingId (for curtain). */
  openingId?: string;
  material?: MaterialId;
}

export interface ExteriorElement {
  id: string;
  name: string;
  kind: 'driveway' | 'walkway' | 'patio' | 'lawn' | 'boundary-wall' | 'gate' | 'tree' | 'planter' | 'step';
  position: Vec3;
  dimensions: Vec3;
  rotationY?: number;
  material: MaterialId;
  collidable: boolean;
}

export interface FloorConfig {
  id: string;
  name: string;
  levelIndex: number; // 0 = Ground Floor, 1 = First Floor
  /** Walkable top surface Y elevation in metres. */
  elevation: number;
  /** Clear floor-to-ceiling height in metres. */
  ceilingHeight: number;
  slabThickness: number;
  /** Rectangular slab zones forming this floor's structural deck. */
  slabs: SlabRect[];
  /** Rectangular cutouts (e.g., stairwell void) punched through the slab. */
  cutouts: SlabRect[];
}

export interface PlotConfig {
  width: number;  // X span in metres
  length: number; // Z span in metres
  orientationDeg: number; // North bearing
  groundElevation: number;
  foundationHeight: number;
}

export interface ProjectSchema {
  id: string;
  name: string;
  description: string;
  version: number;
  units: MeasurementUnit;
  updatedAt: string;
  plot: PlotConfig;
  floors: FloorConfig[];
  rooms: RoomConfig[];
  walls: WallConfig[];
  openings: OpeningConfig[];
  stairs: StairConfig[];
  furniture: FurnitureItem[];
  fixtures: InteractiveFixture[];
  exterior: ExteriorElement[];
  spawnPoint: Vec3;
  spawnYaw: number;
}

export type SelectableEntity =
  | { kind: 'project'; id: string }
  | { kind: 'floor'; id: string }
  | { kind: 'room'; id: string }
  | { kind: 'wall'; id: string }
  | { kind: 'opening'; id: string }
  | { kind: 'stair'; id: string }
  | { kind: 'furniture'; id: string }
  | { kind: 'fixture'; id: string }
  | { kind: 'exterior'; id: string };
