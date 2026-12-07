import {
  normalizeCardinalOrientation,
  rotateProjectGeometry,
} from '@/engine/geometry/orientation';
import { ARCHITECTURAL_DEFAULTS } from '@/engine/schema/defaults';
import type {
  ExteriorElement,
  FloorConfig,
  FurnitureItem,
  InteractiveFixture,
  MaterialId,
  OpeningConfig,
  ProjectSchema,
  RoomCategory,
  RoomConfig,
  SlabRect,
  StairConfig,
  WallConfig,
} from '@/engine/schema/types';
import type { MeasurementUnit } from '@/utils/units';

export type StructureArchetype =
  | 'two-bay'
  | 'l-courtyard'
  | 'open-pavilion'
  | 'central-atrium';

export type ArchitecturalStyle =
  | 'contemporary-timber'
  | 'warm-limestone'
  | 'minimal-slate';

export interface RoomRequirement {
  id: string;
  name: string;
  category: RoomCategory;
  targetWidth: number;
  targetDepth: number;
  floorPreference: 'ground' | 'upper' | 'auto';
}

export interface HouseGeneratorInput {
  projectName: string;
  units: MeasurementUnit;
  plotWidth: number;
  plotLength: number;
  orientationDeg: number;
  floorCount: 1 | 2;
  groundCeilingHeight: number;
  upperCeilingHeight: number;
  exteriorWallThickness: number;
  interiorWallThickness: number;
  includeBalcony: boolean;
  exteriorMaterial: MaterialId;
  style?: ArchitecturalStyle;
  archetype?: StructureArchetype;
  rooms: RoomRequirement[];
}

export interface HouseStructureOption {
  archetype: StructureArchetype;
  title: string;
  tagline: string;
  highlights: string[];
  builtUpAreaSqM: number;
  footprintLabel: string;
  project: ProjectSchema;
}

export const STRUCTURE_ARCHETYPES: {
  id: StructureArchetype;
  title: string;
  tagline: string;
  highlights: string[];
}[] = [
  {
    id: 'two-bay',
    title: 'Linear Two-Bay Spine',
    tagline: 'Balanced dual-bay volume with central structural spine',
    highlights: ['Compact efficient footprint', 'Clear living & service bays', 'Aligned upper suites'],
  },
  {
    id: 'l-courtyard',
    title: 'L-Shaped Courtyard',
    tagline: 'Stepped L-wing framing a private outdoor courtyard patio',
    highlights: ['True L-shaped floor slab', 'Sheltered front courtyard deck', 'Dual-aspect natural light'],
  },
  {
    id: 'open-pavilion',
    title: 'Open-Plan Pavilion',
    tagline: 'Full-width front great room uniting living & kitchen',
    highlights: ['Wide unobstructed social hall', 'Full-span glass frontage', 'Private rear/upper suites'],
  },
  {
    id: 'central-atrium',
    title: 'Central Gallery Split',
    tagline: 'Central foyer & stair gallery separating social and private wings',
    highlights: ['Dedicated central gallery spine', 'Public/private wing separation', 'Cross-ventilation layout'],
  },
];

const STYLE_PALETTES: Record<
  ArchitecturalStyle,
  {
    wallMain: MaterialId;
    wallAccent: MaterialId;
    frame: MaterialId;
    interiorWall: MaterialId;
    plazaPaver: MaterialId;
    boundary: MaterialId;
  }
> = {
  'contemporary-timber': {
    wallMain: 'wood-slats-dark',
    wallAccent: 'concrete-white-frame',
    frame: 'concrete-white-frame',
    interiorWall: 'plaster-cream',
    plazaPaver: 'paver-limestone',
    boundary: 'hedge-foliage',
  },
  'warm-limestone': {
    wallMain: 'stucco-warm',
    wallAccent: 'brick-terracotta',
    frame: 'stucco-warm',
    interiorWall: 'plaster-sand',
    plazaPaver: 'tile-marble',
    boundary: 'stucco-warm',
  },
  'minimal-slate': {
    wallMain: 'stucco-slate',
    wallAccent: 'concrete-white-frame',
    frame: 'stucco-slate',
    interiorWall: 'plaster-cream',
    plazaPaver: 'concrete-paver',
    boundary: 'hedge-foliage',
  },
};

export const GENERATOR_PRESETS: Record<
  'family-villa' | 'compact-courtyard' | 'modern-duplex',
  { label: string; description: string; input: HouseGeneratorInput }
> = {
  'family-villa': {
    label: '2-Storey Family Villa',
    description: '16m × 20m plot • Living, Kitchen, 2 Baths, Master Bed, Balcony',
    input: {
      projectName: 'Villa Meridian',
      units: 'm',
      plotWidth: 16,
      plotLength: 20,
      orientationDeg: 0,
      floorCount: 2,
      groundCeilingHeight: 3.0,
      upperCeilingHeight: 2.9,
      exteriorWallThickness: 0.22,
      interiorWallThickness: 0.14,
      includeBalcony: true,
      exteriorMaterial: 'wood-slats-dark',
      style: 'contemporary-timber',
      rooms: [
        { id: 'req-living', name: 'Living Room', category: 'living', targetWidth: 5.6, targetDepth: 5.0, floorPreference: 'ground' },
        { id: 'req-kitchen', name: 'Kitchen & Dining', category: 'kitchen', targetWidth: 5.6, targetDepth: 4.0, floorPreference: 'ground' },
        { id: 'req-bath-g', name: 'Ground Bathroom', category: 'bathroom', targetWidth: 4.4, targetDepth: 3.3, floorPreference: 'ground' },
        { id: 'req-bed-1', name: 'Master Bedroom', category: 'bedroom', targetWidth: 5.6, targetDepth: 5.0, floorPreference: 'upper' },
        { id: 'req-bath-u', name: 'Upper Bathroom', category: 'bathroom', targetWidth: 5.6, targetDepth: 4.0, floorPreference: 'upper' },
      ],
    },
  },
  'compact-courtyard': {
    label: '1-Storey Courtyard Home',
    description: '14m × 16m plot • Single-level open living, kitchen, 2 bedrooms, bath',
    input: {
      projectName: 'Courtyard Pavilion',
      units: 'm',
      plotWidth: 14,
      plotLength: 16,
      orientationDeg: 0,
      floorCount: 1,
      groundCeilingHeight: 3.1,
      upperCeilingHeight: 2.9,
      exteriorWallThickness: 0.22,
      interiorWallThickness: 0.14,
      includeBalcony: false,
      exteriorMaterial: 'stucco-warm',
      style: 'warm-limestone',
      rooms: [
        { id: 'req-living', name: 'Living Room', category: 'living', targetWidth: 5.2, targetDepth: 4.8, floorPreference: 'ground' },
        { id: 'req-kitchen', name: 'Kitchen & Dining', category: 'kitchen', targetWidth: 5.2, targetDepth: 3.8, floorPreference: 'ground' },
        { id: 'req-bed-1', name: 'Primary Bedroom', category: 'bedroom', targetWidth: 4.2, targetDepth: 4.4, floorPreference: 'ground' },
        { id: 'req-bath-1', name: 'Main Bathroom', category: 'bathroom', targetWidth: 4.2, targetDepth: 2.4, floorPreference: 'ground' },
        { id: 'req-bed-2', name: 'Guest Bedroom', category: 'bedroom', targetWidth: 4.2, targetDepth: 3.4, floorPreference: 'ground' },
      ],
    },
  },
  'modern-duplex': {
    label: '3-Bed Modern Townhome',
    description: '18m × 22m plot • Generous 2-storey 3-bedroom layout with balcony',
    input: {
      projectName: 'Atelier Residence',
      units: 'm',
      plotWidth: 18,
      plotLength: 22,
      orientationDeg: 15,
      floorCount: 2,
      groundCeilingHeight: 3.1,
      upperCeilingHeight: 2.95,
      exteriorWallThickness: 0.24,
      interiorWallThickness: 0.14,
      includeBalcony: true,
      exteriorMaterial: 'stucco-slate',
      style: 'minimal-slate',
      rooms: [
        { id: 'req-living', name: 'Great Room', category: 'living', targetWidth: 6.2, targetDepth: 5.6, floorPreference: 'ground' },
        { id: 'req-kitchen', name: 'Kitchen & Dining', category: 'kitchen', targetWidth: 6.2, targetDepth: 4.6, floorPreference: 'ground' },
        { id: 'req-bed-g', name: 'Guest Suite', category: 'bedroom', targetWidth: 4.8, targetDepth: 4.0, floorPreference: 'ground' },
        { id: 'req-bath-g', name: 'Powder Room', category: 'bathroom', targetWidth: 4.8, targetDepth: 2.6, floorPreference: 'ground' },
        { id: 'req-bed-1', name: 'Master Suite', category: 'bedroom', targetWidth: 6.2, targetDepth: 5.4, floorPreference: 'upper' },
        { id: 'req-bath-u', name: 'Master Bath', category: 'bathroom', targetWidth: 6.2, targetDepth: 3.4, floorPreference: 'upper' },
        { id: 'req-bed-2', name: 'Bedroom 2', category: 'bedroom', targetWidth: 4.8, targetDepth: 4.4, floorPreference: 'upper' },
      ],
    },
  },
};

function floorMaterialForCategory(cat: RoomCategory): MaterialId {
  switch (cat) {
    case 'kitchen':
    case 'hallway':
    case 'balcony':
    case 'terrace':
      return 'paver-limestone';
    case 'garage':
      return 'concrete-smooth';
    case 'bathroom':
      return 'tile-ceramic';
    default:
      return 'wood-oak';
  }
}

interface PlacedRoom {
  req: RoomRequirement;
  room: RoomConfig;
  bay: 'west' | 'east' | 'center' | 'front';
}

function packBayFrontToBack(
  reqs: RoomRequirement[],
  floorId: string,
  bay: PlacedRoom['bay'],
  bayX: number,
  bayWidth: number,
  minZ: number,
  maxZ: number
): PlacedRoom[] {
  const totalDepth = maxZ - minZ;
  const rawSum = reqs.reduce((s, r) => s + Math.max(1.8, r.targetDepth), 0) || totalDepth;
  const scale = totalDepth / rawSum;

  const placed: PlacedRoom[] = [];
  let zCursor = maxZ;
  reqs.forEach((req, idx) => {
    const isLast = idx === reqs.length - 1;
    const depth = isLast
      ? zCursor - minZ
      : Math.max(1.8, Math.round(req.targetDepth * scale * 20) / 20);
    const zStart = zCursor - depth;
    const roomId = `room-${floorId}-${bay}-${idx}-${req.category}`;
    placed.push({
      req,
      bay,
      room: {
        id: roomId,
        name: req.name,
        floorId,
        category: req.category,
        bounds: {
          x: bayX,
          z: zStart,
          width: bayWidth,
          depth,
        },
        floorMaterial: floorMaterialForCategory(req.category),
        lightOn: req.category !== 'balcony',
        lightIntensity: req.category === 'kitchen' ? 1.25 : 1.1,
      },
    });
    zCursor = zStart;
  });

  return placed;
}

function packStripLeftToRight(
  reqs: RoomRequirement[],
  floorId: string,
  bay: PlacedRoom['bay'],
  minX: number,
  maxX: number,
  zStart: number,
  depth: number
): PlacedRoom[] {
  const totalW = maxX - minX;
  const rawSum = reqs.reduce((s, r) => s + Math.max(2.0, r.targetWidth), 0) || totalW;
  const scale = totalW / rawSum;

  const placed: PlacedRoom[] = [];
  let xCursor = minX;
  reqs.forEach((req, idx) => {
    const isLast = idx === reqs.length - 1;
    const width = isLast
      ? maxX - xCursor
      : Math.max(2.0, Math.round(req.targetWidth * scale * 20) / 20);
    const roomId = `room-${floorId}-${bay}-${idx}-${req.category}`;
    placed.push({
      req,
      bay,
      room: {
        id: roomId,
        name: req.name,
        floorId,
        category: req.category,
        bounds: {
          x: xCursor,
          z: zStart,
          width,
          depth,
        },
        floorMaterial: floorMaterialForCategory(req.category),
        lightOn: req.category !== 'balcony',
        lightIntensity: req.category === 'kitchen' ? 1.25 : 1.1,
      },
    });
    xCursor += width;
  });
  return placed;
}

function clampOffset(offset: number, width: number, wallLen: number): number {
  const margin = width / 2 + 0.22;
  if (wallLen <= margin * 2) return wallLen / 2;
  return Math.max(margin, Math.min(wallLen - margin, offset));
}

function populateRoomFixturesAndFurniture(
  rooms: RoomConfig[],
  floors: FloorConfig[]
): { fixtures: InteractiveFixture[]; furniture: FurnitureItem[] } {
  const fixtures: InteractiveFixture[] = [];
  const furniture: FurnitureItem[] = [];

  rooms.forEach((room, idx) => {
    if (room.category === 'balcony' || room.category === 'terrace') return;
    const cx = room.bounds.x + room.bounds.width / 2;
    const cz = room.bounds.z + room.bounds.depth / 2;
    const floorObj = floors.find((f) => f.id === room.floorId);
    const ceilH = floorObj?.ceilingHeight ?? 3.0;

    fixtures.push({
      id: `fix-sw-${room.id}`,
      name: `${room.name} Light Switch`,
      kind: 'light-switch',
      floorId: room.floorId,
      roomId: room.id,
      position: [
        room.bounds.x + room.bounds.width - 0.25,
        1.25,
        room.bounds.z + room.bounds.depth - 0.18,
      ],
      rotationY: Math.PI,
      dimensions: [0.1, 0.14, 0.03],
      isOn: room.lightOn,
      targetRoomId: room.id,
    });

    if (room.category === 'living') {
      fixtures.push({
        id: `fix-fan-${room.id}`,
        name: `${room.name} Ceiling Fan`,
        kind: 'ceiling-fan',
        floorId: room.floorId,
        roomId: room.id,
        position: [cx, ceilH - 0.28, cz],
        rotationY: 0,
        dimensions: [1.3, 0.28, 1.3],
        isOn: true,
        material: 'wood-walnut',
      });
      furniture.push(
        {
          id: `furn-sofa-${idx}`,
          name: 'Lounge Sofa',
          floorId: room.floorId,
          roomId: room.id,
          kind: 'sofa',
          position: [room.bounds.x + 0.95, 0, cz],
          rotationY: Math.PI / 2,
          dimensions: [Math.min(2.2, room.bounds.depth * 0.45), 0.82, 0.88],
          primaryMaterial: 'fabric-charcoal',
          secondaryMaterial: 'wood-walnut',
          collidable: true,
        },
        {
          id: `furn-coffee-${idx}`,
          name: 'Walnut Coffee Table',
          floorId: room.floorId,
          roomId: room.id,
          kind: 'coffee-table',
          position: [cx - 0.1, 0, cz],
          rotationY: 0,
          dimensions: [1.05, 0.42, 0.6],
          primaryMaterial: 'wood-walnut',
          secondaryMaterial: 'metal-charcoal',
          collidable: true,
        },
        {
          id: `furn-tv-${idx}`,
          name: 'Media Console & TV',
          floorId: room.floorId,
          roomId: room.id,
          kind: 'tv-console',
          position: [cx + 0.35, 0, room.bounds.z + 0.34],
          rotationY: 0,
          dimensions: [1.45, 1.32, 0.4],
          primaryMaterial: 'wood-walnut',
          secondaryMaterial: 'metal-charcoal',
          collidable: true,
          interactive: true,
          isActive: true,
        }
      );
    } else if (room.category === 'kitchen' || room.category === 'dining') {
      furniture.push(
        {
          id: `furn-counter-${idx}`,
          name: 'Kitchen Counter',
          floorId: room.floorId,
          roomId: room.id,
          kind: 'kitchen-counter',
          position: [room.bounds.x + 0.52, 0, cz],
          rotationY: Math.PI / 2,
          dimensions: [Math.min(2.4, room.bounds.depth * 0.56), 0.9, 0.65],
          primaryMaterial: 'plaster-cream',
          secondaryMaterial: 'tile-marble',
          collidable: true,
        },
        {
          id: `furn-island-${idx}`,
          name: 'Kitchen Island',
          floorId: room.floorId,
          roomId: room.id,
          kind: 'kitchen-island',
          position: [cx + 0.35, 0, cz],
          rotationY: 0,
          dimensions: [1.35, 0.9, 0.78],
          primaryMaterial: 'wood-walnut',
          secondaryMaterial: 'tile-marble',
          collidable: true,
        }
      );
    } else if (room.category === 'bedroom' || room.category === 'study') {
      if (room.category === 'bedroom') {
        fixtures.push({
          id: `fix-fan-${room.id}`,
          name: `${room.name} Ceiling Fan`,
          kind: 'ceiling-fan',
          floorId: room.floorId,
          roomId: room.id,
          position: [cx, ceilH - 0.28, cz],
          rotationY: 0,
          dimensions: [1.22, 0.28, 1.22],
          isOn: false,
          material: 'wood-oak',
        });
        const isEastBay = room.bounds.x >= 0;
        furniture.push({
          id: `furn-bed-${idx}`,
          name: 'Platform Bed',
          floorId: room.floorId,
          roomId: room.id,
          kind: 'bed',
          position: [
            isEastBay
              ? room.bounds.x + room.bounds.width - 1.28
              : room.bounds.x + 1.32,
            0,
            cz,
          ],
          rotationY: isEastBay ? -Math.PI / 2 : Math.PI / 2,
          dimensions: [
            Math.min(1.8, room.bounds.depth * 0.55),
            0.92,
            Math.min(1.95, room.bounds.width * 0.52),
          ],
          primaryMaterial: 'fabric-linen',
          secondaryMaterial: 'wood-walnut',
          collidable: true,
        });
      } else {
        furniture.push({
          id: `furn-desk-${idx}`,
          name: 'Architectural Desk',
          floorId: room.floorId,
          roomId: room.id,
          kind: 'desk',
          position: [cx, 0, cz],
          rotationY: 0,
          dimensions: [1.3, 0.76, 0.64],
          primaryMaterial: 'wood-oak',
          secondaryMaterial: 'metal-charcoal',
          collidable: true,
        });
      }
    } else if (room.category === 'bathroom') {
      furniture.push({
        id: `furn-vanity-${idx}`,
        name: 'Vanity & Mirror',
        floorId: room.floorId,
        roomId: room.id,
        kind: 'vanity',
        position: [cx, 0, room.bounds.z + 0.42],
        rotationY: 0,
        dimensions: [Math.min(1.05, room.bounds.width * 0.5), 1.8, 0.48],
        primaryMaterial: 'wood-oak',
        secondaryMaterial: 'tile-marble',
        collidable: true,
      });
    }
  });

  return { fixtures, furniture };
}

function buildExteriorSite(
  plotWidth: number,
  plotLength: number,
  maxZ: number,
  doorWorldX: number,
  palette: (typeof STYLE_PALETTES)[ArchitecturalStyle],
  extraPatio?: SlabRect
): ExteriorElement[] {
  const frontWalkLen = Math.max(2.0, plotLength / 2 - maxZ - 0.4);
  const items: ExteriorElement[] = [
    {
      id: 'ext-step-1',
      name: 'Porch Step 1',
      kind: 'step',
      position: [doorWorldX, 0.05, maxZ + 0.65],
      dimensions: [3.2, 0.1, 0.45],
      material: palette.plazaPaver,
      collidable: true,
    },
    {
      id: 'ext-step-2',
      name: 'Porch Step 2',
      kind: 'step',
      position: [doorWorldX, 0.1, maxZ + 0.22],
      dimensions: [3.2, 0.2, 0.45],
      material: palette.plazaPaver,
      collidable: true,
    },
    {
      id: 'ext-walkway',
      name: 'Entry Plaza Walkway',
      kind: 'walkway',
      position: [doorWorldX, 0.012, maxZ + 0.9 + frontWalkLen / 2],
      dimensions: [3.4, 0.024, frontWalkLen],
      material: palette.plazaPaver,
      collidable: false,
    },
    {
      id: 'ext-bound-north',
      name: 'North Boundary',
      kind: 'boundary-wall',
      position: [0, 0.95, -plotLength / 2 + 0.18],
      dimensions: [plotWidth, 1.9, 0.35],
      material: palette.boundary,
      collidable: true,
    },
    {
      id: 'ext-bound-west',
      name: 'West Boundary',
      kind: 'boundary-wall',
      position: [-plotWidth / 2 + 0.18, 0.95, 0],
      dimensions: [0.35, 1.9, plotLength],
      material: palette.boundary,
      collidable: true,
    },
    {
      id: 'ext-bound-east',
      name: 'East Boundary',
      kind: 'boundary-wall',
      position: [plotWidth / 2 - 0.18, 0.95, 0],
      dimensions: [0.35, 1.9, plotLength],
      material: palette.boundary,
      collidable: true,
    },
    {
      id: 'ext-tree-fl',
      name: 'Front Canopy Tree',
      kind: 'tree',
      position: [-plotWidth / 2 + 1.8, 0, plotLength / 2 - 2.2],
      dimensions: [1.6, 4.6, 1.6],
      material: 'grass-lawn',
      collidable: true,
    },
    {
      id: 'ext-tree-fr',
      name: 'Front Corner Palm',
      kind: 'tree',
      position: [plotWidth / 2 - 1.6, 0, plotLength / 2 - 3.6],
      dimensions: [1.4, 5.4, 1.4],
      material: 'grass-lawn',
      collidable: true,
    },
  ];

  if (extraPatio) {
    items.push({
      id: 'ext-courtyard-patio',
      name: 'Courtyard Patio Deck',
      kind: 'patio',
      position: [
        extraPatio.x + extraPatio.width / 2,
        0.12,
        extraPatio.z + extraPatio.depth / 2,
      ],
      dimensions: [extraPatio.width, 0.24, extraPatio.depth],
      material: palette.plazaPaver,
      collidable: true,
    });
  }

  return items;
}

function splitRequirementsByFloor(input: HouseGeneratorInput) {
  const isTwoStorey = input.floorCount === 2;
  const groundReqs: RoomRequirement[] = [];
  const upperReqs: RoomRequirement[] = [];

  for (const r of input.rooms) {
    if (!isTwoStorey) {
      groundReqs.push(r);
    } else if (r.floorPreference === 'ground') {
      groundReqs.push(r);
    } else if (r.floorPreference === 'upper') {
      upperReqs.push(r);
    } else if (
      r.category === 'living' ||
      r.category === 'kitchen' ||
      r.category === 'dining' ||
      r.category === 'garage'
    ) {
      groundReqs.push(r);
    } else {
      upperReqs.push(r);
    }
  }

  if (groundReqs.length === 0) {
    groundReqs.push({
      id: 'auto-living',
      name: 'Living Room',
      category: 'living',
      targetWidth: 5.2,
      targetDepth: 5.0,
      floorPreference: 'ground',
    });
  }
  if (isTwoStorey && upperReqs.length === 0) {
    upperReqs.push({
      id: 'auto-master-bed',
      name: 'Master Bedroom',
      category: 'bedroom',
      targetWidth: 5.2,
      targetDepth: 5.0,
      floorPreference: 'upper',
    });
  }

  return { groundReqs, upperReqs, isTwoStorey };
}

export function generateProceduralHouse(input: HouseGeneratorInput): ProjectSchema {
  const archetype: StructureArchetype = input.archetype ?? 'two-bay';
  const style: ArchitecturalStyle = input.style ?? 'contemporary-timber';
  const palette = STYLE_PALETTES[style];
  const extWallMat =
    input.exteriorMaterial && input.style === undefined
      ? input.exteriorMaterial
      : palette.wallMain;

  const rawPlotWidth = Math.max(11, Math.min(50, input.plotWidth));
  const rawPlotLength = Math.max(12, Math.min(55, input.plotLength));
  const cardinalDeg = normalizeCardinalOrientation(input.orientationDeg);
  const isQuarterTurn = cardinalDeg === 90 || cardinalDeg === 270;
  // Swap build plot bounds on 90/270 deg so rotated geometry fits the user's [plotWidth x plotLength]
  const plotWidth = isQuarterTurn ? rawPlotLength : rawPlotWidth;
  const plotLength = isQuarterTurn ? rawPlotWidth : rawPlotLength;
  const extT = Math.max(0.15, Math.min(0.4, input.exteriorWallThickness));
  const intT = Math.max(0.1, Math.min(0.25, input.interiorWallThickness));
  const plinthH = ARCHITECTURAL_DEFAULTS.plinthHeight;
  const slabT = ARCHITECTURAL_DEFAULTS.slabThickness;
  const groundElev = plinthH;
  const groundCeil = Math.max(2.4, Math.min(4.5, input.groundCeilingHeight));
  const firstElev = groundElev + groundCeil + slabT;
  const firstCeil = Math.max(2.4, Math.min(4.2, input.upperCeilingHeight));

  const { groundReqs, upperReqs, isTwoStorey } = splitRequirementsByFloor(input);
  const balconyDepth = isTwoStorey && input.includeBalcony ? 1.75 : 0;

  const ctx: InternalGenContext = {
    input,
    archetype,
    palette,
    extWallMat,
    plotWidth,
    plotLength,
    extT,
    intT,
    plinthH,
    slabT,
    groundElev,
    groundCeil,
    firstElev,
    firstCeil,
    groundReqs,
    upperReqs,
    isTwoStorey,
    balconyDepth,
  };

  let project: ProjectSchema;
  if (archetype === 'l-courtyard') {
    project = buildLCourtyardHouse(ctx);
  } else if (archetype === 'open-pavilion') {
    project = buildOpenPavilionHouse(ctx);
  } else if (archetype === 'central-atrium') {
    project = buildCentralAtriumHouse(ctx);
  } else {
    project = buildTwoBayHouse(ctx);
  }

  return rotateProjectGeometry(project, cardinalDeg, {
    storedOrientationDeg: cardinalDeg,
    preservePlotDimensions: false,
  });
}

interface InternalGenContext {
  input: HouseGeneratorInput;
  archetype: StructureArchetype;
  palette: (typeof STYLE_PALETTES)[ArchitecturalStyle];
  extWallMat: MaterialId;
  plotWidth: number;
  plotLength: number;
  extT: number;
  intT: number;
  plinthH: number;
  slabT: number;
  groundElev: number;
  groundCeil: number;
  firstElev: number;
  firstCeil: number;
  groundReqs: RoomRequirement[];
  upperReqs: RoomRequirement[];
  isTwoStorey: boolean;
  balconyDepth: number;
}

function buildTwoBayHouse(ctx: InternalGenContext): ProjectSchema {
  const {
    input,
    palette,
    extWallMat,
    plotWidth,
    plotLength,
    extT,
    intT,
    plinthH,
    slabT,
    groundElev,
    groundCeil,
    firstElev,
    firstCeil,
    groundReqs,
    upperReqs,
    isTwoStorey,
    balconyDepth,
  } = ctx;

  const groundWestReqs = groundReqs.filter(
    (r) => r.category === 'living' || r.category === 'kitchen' || r.category === 'dining'
  );
  const groundEastReqs = groundReqs.filter(
    (r) => r.category !== 'living' && r.category !== 'kitchen' && r.category !== 'dining'
  );
  if (groundWestReqs.length === 0 && groundEastReqs.length > 0) {
    groundWestReqs.push(groundEastReqs.shift()!);
  }
  if (groundEastReqs.length === 0 && !isTwoStorey && groundWestReqs.length > 1) {
    groundEastReqs.push(groundWestReqs.pop()!);
  }
  if (isTwoStorey && !groundEastReqs.some((r) => r.category === 'hallway')) {
    groundEastReqs.unshift({
      id: 'auto-stair-hall',
      name: 'Staircase Hall',
      category: 'hallway',
      targetWidth: 4.0,
      targetDepth: 5.4,
      floorPreference: 'ground',
    });
  }

  // Place ALL user upper rooms cleanly on West bay (never drop any room!)
  const upperWestReqs = [...upperReqs];

  const maxHouseW = Math.max(7.2, plotWidth - 2.6);
  const maxHouseD = Math.max(7.4, plotLength - 5.4 - balconyDepth);

  const desiredWestW = Math.max(
    3.8,
    ...groundWestReqs.map((r) => r.targetWidth),
    ...upperWestReqs.map((r) => r.targetWidth)
  );
  const desiredEastW = Math.max(
    3.4,
    ...groundEastReqs.map((r) => r.targetWidth)
  );

  const totalDesiredW = desiredWestW + desiredEastW;
  const wScale = totalDesiredW > maxHouseW ? maxHouseW / totalDesiredW : 1;
  const westW = Math.round(desiredWestW * wScale * 20) / 20;
  const eastW = Math.round(desiredEastW * wScale * 20) / 20;
  const houseW = westW + eastW;

  const groundWestD = groundWestReqs.reduce((s, r) => s + r.targetDepth, 0);
  const groundEastD = groundEastReqs.reduce((s, r) => s + r.targetDepth, 0);
  const upperWestD = upperWestReqs.reduce((s, r) => s + r.targetDepth, 0);

  const rawHouseD = Math.max(7.8, groundWestD, groundEastD, upperWestD);
  const houseD = Math.round(Math.min(maxHouseD, rawHouseD) * 20) / 20;

  const minX = -houseW / 2;
  const maxX = houseW / 2;
  const spineX = minX + westW;
  const minZ = -houseD / 2 - (balconyDepth > 0 ? 0.4 : 0);
  const maxZ = minZ + houseD;

  const floors: FloorConfig[] = [
    {
      id: 'floor-ground',
      name: 'Ground Floor',
      levelIndex: 0,
      elevation: groundElev,
      ceilingHeight: groundCeil,
      slabThickness: slabT,
      slabs: [
        {
          id: 'slab-ground-main',
          x: minX,
          z: minZ,
          width: houseW,
          depth: houseD,
          material: palette.plazaPaver,
        },
      ],
      cutouts: [],
    },
  ];

  const stairs: StairConfig[] = [];
  let cutoutX = maxX - 1.65;
  let cutoutZ = minZ + 2.0;
  let cutoutW = 1.54;
  let cutoutD = 4.2;

  if (isTwoStorey) {
    const totalRise = firstElev - groundElev;
    const stepCount = Math.max(12, Math.round(totalRise / 0.195));
    const maxAllowedRun = Math.max(2.8, houseD - 2.4);
    const totalRun = Math.min(maxAllowedRun, stepCount * 0.26);
    const stairStartZ = maxZ - 1.15;
    const stairCenterX = maxX - 0.88;

    cutoutW = 1.54;
    cutoutX = maxX - cutoutW - 0.11;
    cutoutZ = stairStartZ - totalRun - 0.16;
    cutoutD = totalRun + 0.32;

    stairs.push({
      id: 'stair-main',
      name: 'Main Oak Staircase',
      fromFloorId: 'floor-ground',
      toFloorId: 'floor-first',
      start: [stairCenterX, stairStartZ],
      direction: [0, -1],
      width: 1.24,
      totalRise,
      totalRun,
      stepCount,
      hasHandrails: true,
      treadMaterial: 'wood-oak',
      stringerMaterial: 'metal-charcoal',
    });

    const firstSlabs: SlabRect[] = [
      {
        id: 'slab-first-main',
        x: minX,
        z: minZ,
        width: houseW,
        depth: houseD,
        material: palette.frame,
      },
    ];
    if (balconyDepth > 0) {
      firstSlabs.push({
        id: 'slab-first-balcony',
        x: minX,
        z: maxZ,
        width: houseW,
        depth: balconyDepth,
        material: palette.frame,
      });
    }

    floors.push({
      id: 'floor-first',
      name: 'First Floor',
      levelIndex: 1,
      elevation: firstElev,
      ceilingHeight: firstCeil,
      slabThickness: slabT,
      slabs: firstSlabs,
      cutouts: [
        {
          id: 'cutout-stairwell',
          x: cutoutX,
          z: cutoutZ,
          width: cutoutW,
          depth: cutoutD,
        },
      ],
    });
  }

  const groundWest = packBayFrontToBack(
    groundWestReqs,
    'floor-ground',
    'west',
    minX,
    westW,
    minZ,
    maxZ
  );

  const groundEast: PlacedRoom[] = [];
  if (groundEastReqs.length > 0) {
    if (isTwoStorey && stairs.length > 0 && groundEastReqs.length > 1) {
      const stairReq = groundEastReqs[0];
      const otherEastReqs = groundEastReqs.slice(1);
      const minHallDepth = Math.min(houseD - 2.0, stairs[0].totalRun + 1.45);
      const desiredOtherSum = otherEastReqs.reduce((s, r) => s + r.targetDepth, 0);
      const hallDepth = Math.max(
        minHallDepth,
        Math.min(
          houseD - 2.0,
          houseD * (stairReq.targetDepth / (stairReq.targetDepth + desiredOtherSum))
        )
      );
      groundEast.push(
        ...packBayFrontToBack(
          [stairReq],
          'floor-ground',
          'east',
          spineX,
          eastW,
          maxZ - hallDepth,
          maxZ
        ),
        ...packBayFrontToBack(
          otherEastReqs,
          'floor-ground',
          'east',
          spineX,
          eastW,
          minZ,
          maxZ - hallDepth
        )
      );
    } else {
      groundEast.push(
        ...packBayFrontToBack(
          groundEastReqs,
          'floor-ground',
          'east',
          spineX,
          eastW,
          minZ,
          maxZ
        )
      );
    }
  }

  const upperWest = isTwoStorey
    ? packBayFrontToBack(
        upperWestReqs,
        'floor-first',
        'west',
        minX,
        westW,
        minZ,
        maxZ
      )
    : [];

  const upperEast: PlacedRoom[] = isTwoStorey
    ? [
        {
          req: {
            id: 'auto-landing',
            name: 'Upper Landing',
            category: 'hallway',
            targetWidth: eastW,
            targetDepth: houseD,
            floorPreference: 'upper',
          },
          bay: 'east',
          room: {
            id: 'room-floor-first-landing',
            name: 'Upper Landing',
            floorId: 'floor-first',
            category: 'hallway',
            bounds: { x: spineX, z: minZ, width: eastW, depth: houseD },
            floorMaterial: 'wood-oak',
            lightOn: true,
            lightIntensity: 1.05,
          },
        },
      ]
    : [];

  const rooms: RoomConfig[] = [
    ...groundWest.map((p) => p.room),
    ...groundEast.map((p) => p.room),
    ...upperWest.map((p) => p.room),
    ...upperEast.map((p) => p.room),
  ];

  if (isTwoStorey && balconyDepth > 0) {
    rooms.push({
      id: 'room-balcony',
      name: 'Front Balcony',
      floorId: 'floor-first',
      category: 'balcony',
      bounds: { x: minX, z: maxZ, width: houseW, depth: balconyDepth },
      floorMaterial: palette.plazaPaver,
      lightOn: false,
      lightIntensity: 0.6,
    });
  }

  const walls: WallConfig[] = [];
  const openings: OpeningConfig[] = [];

  const buildShell = (
    floorId: string,
    ceilH: number,
    westPlaced: PlacedRoom[],
    eastPlaced: PlacedRoom[]
  ) => {
    const isGround = floorId === 'floor-ground';
    const tag = isGround ? 'g' : 'f';

    const wSouth: WallConfig = {
      id: `wall-${tag}-south`,
      name: `${isGround ? 'Ground' : 'First'} South Facade`,
      floorId,
      start: [minX, maxZ],
      end: [maxX, maxZ],
      thickness: extT,
      height: ceilH,
      isExterior: true,
      material: extWallMat,
    };
    const wNorth: WallConfig = {
      id: `wall-${tag}-north`,
      name: `${isGround ? 'Ground' : 'First'} North Rear`,
      floorId,
      start: [minX, minZ],
      end: [maxX, minZ],
      thickness: extT,
      height: ceilH,
      isExterior: true,
      material: palette.frame,
    };
    const wWest: WallConfig = {
      id: `wall-${tag}-west`,
      name: `${isGround ? 'Ground' : 'First'} West Wall`,
      floorId,
      start: [minX, minZ],
      end: [minX, maxZ],
      thickness: extT,
      height: ceilH,
      isExterior: true,
      material: extWallMat,
    };
    const wEast: WallConfig = {
      id: `wall-${tag}-east`,
      name: `${isGround ? 'Ground' : 'First'} East Wall`,
      floorId,
      start: [maxX, minZ],
      end: [maxX, maxZ],
      thickness: extT,
      height: ceilH,
      isExterior: true,
      material: palette.frame,
    };
    walls.push(wSouth, wNorth, wWest, wEast);

    const frontWest = westPlaced[0]?.room;
    const doorX = frontWest
      ? frontWest.bounds.x + Math.min(frontWest.bounds.width - 1.0, westW * 0.72)
      : minX + westW * 0.65;

    if (isGround) {
      openings.push({
        id: 'open-front-door',
        name: 'Main Entrance Door',
        wallId: wSouth.id,
        kind: 'door',
        offset: clampOffset(doorX - minX, 1.15, houseW),
        width: 1.15,
        height: Math.min(2.35, ceilH - 0.15),
        sillHeight: 0,
        isOpen: true,
        openAngleDeg: 85,
        hingeSide: 'left',
        frameMaterial: 'metal-charcoal',
        leafMaterial: 'wood-walnut',
      });
      if (westW > 3.6) {
        openings.push({
          id: `open-${tag}-living-front-win`,
          name: 'Living Glass Slider',
          wallId: wSouth.id,
          kind: 'window',
          offset: clampOffset(westW * 0.34, Math.min(2.6, westW * 0.45), westW - 1.3),
          width: Math.min(2.6, westW * 0.45),
          height: Math.min(2.35, ceilH - 0.25),
          sillHeight: 0.05,
          isOpen: true,
        });
      }
      openings.push({
        id: 'open-rear-patio-door',
        name: 'Rear Garden Door',
        wallId: wNorth.id,
        kind: 'door',
        offset: clampOffset(westW * 0.55, 1.3, houseW),
        width: 1.3,
        height: 2.15,
        sillHeight: 0,
        isOpen: true,
        openAngleDeg: 85,
        hingeSide: 'right',
      });
    } else if (balconyDepth > 0) {
      openings.push({
        id: 'open-balcony-bed-door',
        name: 'Balcony Glass Door',
        wallId: wSouth.id,
        kind: 'door',
        offset: clampOffset(westW * 0.5, 1.8, houseW),
        width: 1.8,
        height: Math.min(2.35, ceilH - 0.2),
        sillHeight: 0,
        isOpen: true,
        openAngleDeg: 85,
        hingeSide: 'left',
        frameMaterial: 'metal-charcoal',
        leafMaterial: 'glass-clear',
      });
      openings.push({
        id: 'open-balcony-hall-door',
        name: 'Landing Balcony Door',
        wallId: wSouth.id,
        kind: 'door',
        offset: clampOffset(westW + eastW * 0.38, 1.2, houseW),
        width: 1.2,
        height: Math.min(2.35, ceilH - 0.2),
        sillHeight: 0,
        isOpen: true,
        openAngleDeg: 85,
        hingeSide: 'right',
        frameMaterial: 'metal-charcoal',
        leafMaterial: 'glass-clear',
      });
    }

    westPlaced.forEach((p, idx) => {
      const midZ = p.room.bounds.z + p.room.bounds.depth / 2;
      const isBath = p.room.category === 'bathroom';
      const winW = Math.min(1.6, p.room.bounds.depth * 0.42);
      openings.push({
        id: `open-${tag}-west-win-${idx}`,
        name: `${p.room.name} Window`,
        wallId: wWest.id,
        kind: 'window',
        offset: clampOffset(midZ - minZ, winW, houseD),
        width: winW,
        height: isBath ? 0.9 : 1.45,
        sillHeight: isBath ? 1.35 : 0.75,
        isOpen: false,
      });
    });

    if (eastPlaced.length > 0) {
      const spineWall: WallConfig = {
        id: `wall-${tag}-spine`,
        name: `${isGround ? 'Ground' : 'First'} Spine Partition`,
        floorId,
        start: [spineX, minZ],
        end: [spineX, maxZ],
        thickness: intT,
        height: ceilH,
        isExterior: false,
        material: palette.interiorWall,
      };
      walls.push(spineWall);

      if (isGround) {
        const frontEast = eastPlaced[0].room;
        const archZ =
          Math.max(frontWest.bounds.z, frontEast.bounds.z) +
          Math.min(frontWest.bounds.depth, frontEast.bounds.depth) * 0.5;
        openings.push({
          id: `open-${tag}-spine-arch`,
          name: 'Living–Hallway Archway',
          wallId: spineWall.id,
          kind: 'archway',
          offset: clampOffset(archZ - minZ, 1.9, houseD),
          width: 1.9,
          height: Math.min(2.5, ceilH - 0.3),
          sillHeight: 0,
          isOpen: true,
        });
      } else {
        westPlaced.forEach((p, idx) => {
          const midZ = p.room.bounds.z + p.room.bounds.depth / 2;
          openings.push({
            id: `open-${tag}-spine-door-${idx}`,
            name: `${p.room.name} Door`,
            wallId: spineWall.id,
            kind: 'door',
            offset: clampOffset(midZ - minZ, 0.96, houseD),
            width: 0.96,
            height: 2.1,
            sillHeight: 0,
            isOpen: true,
            openAngleDeg: 85,
            hingeSide: idx % 2 === 0 ? 'left' : 'right',
          });
        });
      }
    }

    for (let i = 0; i < westPlaced.length - 1; i++) {
      const frontR = westPlaced[i].room;
      const backR = westPlaced[i + 1].room;
      const partZ = frontR.bounds.z;
      const partWall: WallConfig = {
        id: `wall-${tag}-west-part-${i}`,
        name: `${frontR.name} / ${backR.name} Wall`,
        floorId,
        start: [minX, partZ],
        end: [spineX, partZ],
        thickness: intT,
        height: ceilH,
        isExterior: false,
        material: palette.interiorWall,
      };
      walls.push(partWall);
      const useArch =
        (frontR.category === 'living' &&
          (backR.category === 'kitchen' || backR.category === 'dining')) ||
        (frontR.category === 'dining' && backR.category === 'kitchen');
      openings.push({
        id: `open-${tag}-west-part-${i}`,
        name: useArch ? `${frontR.name}–${backR.name} Archway` : `${backR.name} Door`,
        wallId: partWall.id,
        kind: useArch ? 'archway' : 'door',
        offset: clampOffset(westW * 0.62, useArch ? 2.0 : 0.96, westW),
        width: useArch ? Math.min(2.0, westW * 0.44) : 0.96,
        height: useArch ? Math.min(2.5, ceilH - 0.3) : 2.1,
        sillHeight: 0,
        isOpen: true,
        openAngleDeg: 85,
        hingeSide: 'left',
      });
    }

    for (let i = 0; i < eastPlaced.length - 1; i++) {
      const frontR = eastPlaced[i].room;
      const backR = eastPlaced[i + 1].room;
      const partZ = frontR.bounds.z;
      const partWall: WallConfig = {
        id: `wall-${tag}-east-part-${i}`,
        name: `${frontR.name} / ${backR.name} Wall`,
        floorId,
        start: [spineX, partZ],
        end: [maxX, partZ],
        thickness: intT,
        height: ceilH,
        isExterior: false,
        material: palette.interiorWall,
      };
      walls.push(partWall);
      openings.push({
        id: `open-${tag}-east-part-${i}`,
        name: `${backR.name} Door`,
        wallId: partWall.id,
        kind: 'door',
        offset: clampOffset(1.05, 0.96, eastW),
        width: 0.96,
        height: 2.1,
        sillHeight: 0,
        isOpen: true,
        openAngleDeg: 85,
        hingeSide: 'left',
      });
    }
  };

  buildShell('floor-ground', groundCeil, groundWest, groundEast);
  if (isTwoStorey) {
    buildShell('floor-first', firstCeil, upperWest, upperEast);
    addStairwellAndBalconyGuards(
      walls,
      cutoutX,
      cutoutZ,
      cutoutW,
      cutoutD,
      minX,
      maxX,
      maxZ,
      balconyDepth
    );
  }

  const { fixtures, furniture } = populateRoomFixturesAndFurniture(rooms, floors);
  const frontDoor = openings.find((o) => o.id === 'open-front-door');
  const doorWorldX = frontDoor ? minX + frontDoor.offset : 0;

  return {
    id: `proj-twobay-${Date.now().toString(36)}`,
    name: `${input.projectName.trim() || 'Residence'} (Two-Bay)`,
    description: `Linear two-bay ${input.floorCount}-storey residence (${houseW.toFixed(1)}m × ${houseD.toFixed(1)}m).`,
    version: 2,
    units: input.units,
    updatedAt: new Date().toISOString(),
    plot: {
      width: plotWidth,
      length: plotLength,
      orientationDeg: input.orientationDeg,
      groundElevation: 0,
      foundationHeight: plinthH,
    },
    floors,
    rooms,
    walls,
    openings,
    stairs,
    furniture,
    fixtures,
    exterior: buildExteriorSite(plotWidth, plotLength, maxZ, doorWorldX, palette),
    spawnPoint: [doorWorldX, 0, Math.min(plotLength / 2 - 1.2, maxZ + 2.6)],
    spawnYaw: 0,
  };
}

function buildLCourtyardHouse(ctx: InternalGenContext): ProjectSchema {
  const {
    input,
    palette,
    extWallMat,
    plotWidth,
    plotLength,
    extT,
    intT,
    plinthH,
    slabT,
    groundElev,
    groundCeil,
    firstElev,
    firstCeil,
    groundReqs,
    upperReqs,
    isTwoStorey,
    balconyDepth,
  } = ctx;

  // L-Shaped Courtyard: West Wing projects full depth (minZ..maxZ); East Wing steps back (minZ..courtyZ)
  // creating an outdoor front-east patio courtyard at [spineX..maxX] × [courtyZ..maxZ]
  const groundWestReqs = groundReqs.filter(
    (r) => r.category === 'living' || r.category === 'kitchen' || r.category === 'dining'
  );
  const groundEastReqs = groundReqs.filter(
    (r) => r.category !== 'living' && r.category !== 'kitchen' && r.category !== 'dining'
  );
  if (groundWestReqs.length === 0 && groundEastReqs.length > 0) {
    groundWestReqs.push(groundEastReqs.shift()!);
  }
  if (isTwoStorey && !groundEastReqs.some((r) => r.category === 'hallway')) {
    groundEastReqs.unshift({
      id: 'auto-stair-hall',
      name: 'Staircase Hall',
      category: 'hallway',
      targetWidth: 3.8,
      targetDepth: 5.2,
      floorPreference: 'ground',
    });
  }

  const maxHouseW = Math.max(7.4, plotWidth - 2.6);
  const maxHouseD = Math.max(8.5, plotLength - 5.2 - balconyDepth);

  const rawWestW = Math.max(4.0, ...groundWestReqs.map((r) => r.targetWidth));
  const rawEastW = Math.max(3.6, ...groundEastReqs.map((r) => r.targetWidth));
  const wScale = rawWestW + rawEastW > maxHouseW ? maxHouseW / (rawWestW + rawEastW) : 1;
  const westW = Math.round(rawWestW * wScale * 20) / 20;
  const eastW = Math.round(rawEastW * wScale * 20) / 20;
  const houseW = westW + eastW;

  const westD = Math.round(
    Math.min(
      maxHouseD,
      Math.max(8.8, groundWestReqs.reduce((s, r) => s + r.targetDepth, 0))
    ) * 20
  ) / 20;
  const maxCourtyard = isTwoStorey && groundEastReqs.length > 1 ? 2.2 : 3.2;
  const courtyardDepth = Math.min(maxCourtyard, Math.max(1.8, westD * 0.24));
  const eastD = Math.max(6.2, westD - courtyardDepth);

  const minX = -houseW / 2;
  const maxX = houseW / 2;
  const spineX = minX + westW;
  const minZ = -westD / 2 - (balconyDepth > 0 ? 0.3 : 0);
  const maxZ = minZ + westD;
  const courtyZ = minZ + eastD;

  const floors: FloorConfig[] = [
    {
      id: 'floor-ground',
      name: 'Ground Floor',
      levelIndex: 0,
      elevation: groundElev,
      ceilingHeight: groundCeil,
      slabThickness: slabT,
      slabs: [
        {
          id: 'slab-ground-west',
          x: minX,
          z: minZ,
          width: westW,
          depth: westD,
          material: palette.plazaPaver,
        },
        ...(groundEastReqs.length > 0
          ? [
              {
                id: 'slab-ground-east',
                x: spineX,
                z: minZ,
                width: eastW,
                depth: eastD,
                material: palette.plazaPaver,
              },
            ]
          : []),
      ],
      cutouts: [],
    },
  ];

  const stairs: StairConfig[] = [];
  let cutoutX = maxX - 1.65;
  let cutoutZ = minZ + 1.2;
  let cutoutW = 1.54;
  let cutoutD = 4.0;

  if (isTwoStorey) {
    const totalRise = firstElev - groundElev;
    const stepCount = Math.max(12, Math.round(totalRise / 0.195));
    const maxRun = Math.max(2.8, eastD - 2.2);
    const totalRun = Math.min(maxRun, stepCount * 0.26);
    const stairStartZ = courtyZ - 1.05;
    const stairCenterX = maxX - 0.88;

    cutoutW = 1.54;
    cutoutX = maxX - cutoutW - 0.11;
    cutoutZ = stairStartZ - totalRun - 0.16;
    cutoutD = totalRun + 0.32;

    stairs.push({
      id: 'stair-main',
      name: 'Main Oak Staircase',
      fromFloorId: 'floor-ground',
      toFloorId: 'floor-first',
      start: [stairCenterX, stairStartZ],
      direction: [0, -1],
      width: 1.24,
      totalRise,
      totalRun,
      stepCount,
      hasHandrails: true,
      treadMaterial: 'wood-oak',
      stringerMaterial: 'metal-charcoal',
    });

    const firstSlabs: SlabRect[] = [
      {
        id: 'slab-first-west',
        x: minX,
        z: minZ,
        width: westW,
        depth: westD,
        material: palette.frame,
      },
      {
        id: 'slab-first-east',
        x: spineX,
        z: minZ,
        width: eastW,
        depth: eastD,
        material: palette.frame,
      },
    ];
    if (balconyDepth > 0) {
      firstSlabs.push({
        id: 'slab-first-balcony',
        x: minX,
        z: maxZ,
        width: westW,
        depth: balconyDepth,
        material: palette.frame,
      });
    }

    floors.push({
      id: 'floor-first',
      name: 'First Floor',
      levelIndex: 1,
      elevation: firstElev,
      ceilingHeight: firstCeil,
      slabThickness: slabT,
      slabs: firstSlabs,
      cutouts: [
        {
          id: 'cutout-stairwell',
          x: cutoutX,
          z: cutoutZ,
          width: cutoutW,
          depth: cutoutD,
        },
      ],
    });
  }

  const groundWest = packBayFrontToBack(
    groundWestReqs,
    'floor-ground',
    'west',
    minX,
    westW,
    minZ,
    maxZ
  );
  const groundEast: PlacedRoom[] = [];
  if (groundEastReqs.length > 0) {
    if (isTwoStorey && stairs.length > 0 && groundEastReqs.length > 1) {
      const stairReq = groundEastReqs[0];
      const otherEastReqs = groundEastReqs.slice(1);
      const minHallDepth = Math.min(eastD - 1.8, stairs[0].totalRun + 1.35);
      groundEast.push(
        ...packBayFrontToBack(
          [stairReq],
          'floor-ground',
          'east',
          spineX,
          eastW,
          courtyZ - minHallDepth,
          courtyZ
        ),
        ...packBayFrontToBack(
          otherEastReqs,
          'floor-ground',
          'east',
          spineX,
          eastW,
          minZ,
          courtyZ - minHallDepth
        )
      );
    } else {
      groundEast.push(
        ...packBayFrontToBack(
          groundEastReqs,
          'floor-ground',
          'east',
          spineX,
          eastW,
          minZ,
          courtyZ
        )
      );
    }
  }

  const upperWest = isTwoStorey
    ? packBayFrontToBack(upperReqs, 'floor-first', 'west', minX, westW, minZ, maxZ)
    : [];
  const upperEast: PlacedRoom[] = isTwoStorey
    ? [
        {
          req: {
            id: 'auto-landing',
            name: 'Upper Landing',
            category: 'hallway',
            targetWidth: eastW,
            targetDepth: eastD,
            floorPreference: 'upper',
          },
          bay: 'east',
          room: {
            id: 'room-floor-first-landing',
            name: 'Upper Landing',
            floorId: 'floor-first',
            category: 'hallway',
            bounds: { x: spineX, z: minZ, width: eastW, depth: eastD },
            floorMaterial: 'wood-oak',
            lightOn: true,
            lightIntensity: 1.05,
          },
        },
      ]
    : [];

  const rooms: RoomConfig[] = [
    ...groundWest.map((p) => p.room),
    ...groundEast.map((p) => p.room),
    ...upperWest.map((p) => p.room),
    ...upperEast.map((p) => p.room),
  ];

  if (isTwoStorey && balconyDepth > 0) {
    rooms.push({
      id: 'room-balcony',
      name: 'Front Balcony',
      floorId: 'floor-first',
      category: 'balcony',
      bounds: { x: minX, z: maxZ, width: westW, depth: balconyDepth },
      floorMaterial: palette.plazaPaver,
      lightOn: false,
      lightIntensity: 0.6,
    });
  }

  const walls: WallConfig[] = [];
  const openings: OpeningConfig[] = [];

  const buildLWalls = (
    floorId: string,
    ceilH: number,
    westPlaced: PlacedRoom[],
    eastPlaced: PlacedRoom[]
  ) => {
    const isGround = floorId === 'floor-ground';
    const tag = isGround ? 'g' : 'f';
    const hasEastWing = eastPlaced.length > 0;
    const totalNorthW = hasEastWing ? houseW : westW;

    // L-shaped perimeter walls
    const wWestFront: WallConfig = {
      id: `wall-${tag}-south-west`,
      name: `${isGround ? 'Ground' : 'First'} West Front`,
      floorId,
      start: [minX, maxZ],
      end: [spineX, maxZ],
      thickness: extT,
      height: ceilH,
      isExterior: true,
      material: extWallMat,
    };
    const wWestOuter: WallConfig = {
      id: `wall-${tag}-west`,
      name: `${isGround ? 'Ground' : 'First'} West Wall`,
      floorId,
      start: [minX, minZ],
      end: [minX, maxZ],
      thickness: extT,
      height: ceilH,
      isExterior: true,
      material: extWallMat,
    };
    const wNorth: WallConfig = {
      id: `wall-${tag}-north`,
      name: `${isGround ? 'Ground' : 'First'} North Rear`,
      floorId,
      start: [minX, minZ],
      end: [minX + totalNorthW, minZ],
      thickness: extT,
      height: ceilH,
      isExterior: true,
      material: palette.frame,
    };
    walls.push(wWestFront, wWestOuter, wNorth);

    if (hasEastWing) {
      const wEastCourtyFront: WallConfig = {
        id: `wall-${tag}-courtyard-south`,
        name: `${isGround ? 'Ground' : 'First'} Courtyard Facade`,
        floorId,
        start: [spineX, courtyZ],
        end: [maxX, courtyZ],
        thickness: extT,
        height: ceilH,
        isExterior: true,
        material: extWallMat,
      };
      const wEastOuter: WallConfig = {
        id: `wall-${tag}-east`,
        name: `${isGround ? 'Ground' : 'First'} East Wall`,
        floorId,
        start: [maxX, minZ],
        end: [maxX, courtyZ],
        thickness: extT,
        height: ceilH,
        isExterior: true,
        material: palette.frame,
      };
      // Spine wall spans minZ..courtyZ (interior) + courtyZ..maxZ (courtyard exterior)
      const wSpineInner: WallConfig = {
        id: `wall-${tag}-spine-inner`,
        name: `${isGround ? 'Ground' : 'First'} Spine Partition`,
        floorId,
        start: [spineX, minZ],
        end: [spineX, courtyZ],
        thickness: intT,
        height: ceilH,
        isExterior: false,
        material: palette.interiorWall,
      };
      const wSpineCourty: WallConfig = {
        id: `wall-${tag}-spine-courtyard`,
        name: `${isGround ? 'Ground' : 'First'} Courtyard Side Wall`,
        floorId,
        start: [spineX, courtyZ],
        end: [spineX, maxZ],
        thickness: extT,
        height: ceilH,
        isExterior: true,
        material: extWallMat,
      };
      walls.push(wEastCourtyFront, wEastOuter, wSpineInner, wSpineCourty);

      if (isGround) {
        // Glass patio door opening onto courtyard
        openings.push({
          id: 'open-courtyard-door',
          name: 'Courtyard Patio Door',
          wallId: wSpineCourty.id,
          kind: 'door',
          offset: clampOffset(courtyardDepth * 0.5, 1.3, courtyardDepth),
          width: 1.3,
          height: Math.min(2.25, ceilH - 0.2),
          sillHeight: 0,
          isOpen: true,
          openAngleDeg: 85,
          hingeSide: 'left',
          frameMaterial: 'metal-charcoal',
          leafMaterial: 'glass-clear',
        });
        openings.push({
          id: `open-${tag}-spine-arch`,
          name: 'Living–Hallway Archway',
          wallId: wSpineInner.id,
          kind: 'archway',
          offset: clampOffset(eastD * 0.65, 1.8, eastD),
          width: 1.8,
          height: Math.min(2.45, ceilH - 0.3),
          sillHeight: 0,
          isOpen: true,
        });
      } else {
        westPlaced.forEach((p, idx) => {
          const midZ = p.room.bounds.z + p.room.bounds.depth / 2;
          if (midZ <= courtyZ - 0.5) {
            openings.push({
              id: `open-${tag}-spine-door-${idx}`,
              name: `${p.room.name} Door`,
              wallId: wSpineInner.id,
              kind: 'door',
              offset: clampOffset(midZ - minZ, 0.96, eastD),
              width: 0.96,
              height: 2.1,
              sillHeight: 0,
              isOpen: true,
              openAngleDeg: 85,
              hingeSide: 'left',
            });
          } else {
            openings.push({
              id: `open-${tag}-courtyard-win-${idx}`,
              name: `${p.room.name} Courtyard Window`,
              wallId: wSpineCourty.id,
              kind: 'window',
              offset: clampOffset(midZ - courtyZ, 1.4, courtyardDepth),
              width: 1.4,
              height: 1.5,
              sillHeight: 0.7,
              isOpen: false,
            });
          }
        });
      }

      for (let i = 0; i < eastPlaced.length - 1; i++) {
        const frontR = eastPlaced[i].room;
        const backR = eastPlaced[i + 1].room;
        const partZ = frontR.bounds.z;
        const partWall: WallConfig = {
          id: `wall-${tag}-east-part-${i}`,
          name: `${frontR.name} / ${backR.name} Wall`,
          floorId,
          start: [spineX, partZ],
          end: [maxX, partZ],
          thickness: intT,
          height: ceilH,
          isExterior: false,
          material: palette.interiorWall,
        };
        walls.push(partWall);
        openings.push({
          id: `open-${tag}-east-part-${i}`,
          name: `${backR.name} Door`,
          wallId: partWall.id,
          kind: 'door',
          offset: clampOffset(1.05, 0.96, eastW),
          width: 0.96,
          height: 2.1,
          sillHeight: 0,
          isOpen: true,
          openAngleDeg: 85,
          hingeSide: 'left',
        });
      }
    } else {
      walls.push({
        id: `wall-${tag}-east-single`,
        name: `${isGround ? 'Ground' : 'First'} East Wall`,
        floorId,
        start: [spineX, minZ],
        end: [spineX, maxZ],
        thickness: extT,
        height: ceilH,
        isExterior: true,
        material: extWallMat,
      });
    }

    if (isGround) {
      openings.push({
        id: 'open-front-door',
        name: 'Main Entrance Door',
        wallId: wWestFront.id,
        kind: 'door',
        offset: clampOffset(westW * 0.68, 1.15, westW),
        width: 1.15,
        height: Math.min(2.35, ceilH - 0.15),
        sillHeight: 0,
        isOpen: true,
        openAngleDeg: 85,
        hingeSide: 'left',
        frameMaterial: 'metal-charcoal',
        leafMaterial: 'wood-walnut',
      });
      if (westW > 3.5) {
        openings.push({
          id: 'open-g-front-win',
          name: 'Living Picture Window',
          wallId: wWestFront.id,
          kind: 'window',
          offset: clampOffset(westW * 0.25, 1.6, westW - 1.4),
          width: Math.min(1.8, westW * 0.36),
          height: 2.2,
          sillHeight: 0.1,
          isOpen: false,
        });
      }
    } else if (balconyDepth > 0) {
      openings.push({
        id: 'open-balcony-bed-door',
        name: 'Balcony Glass Door',
        wallId: wWestFront.id,
        kind: 'door',
        offset: clampOffset(westW * 0.5, 1.6, westW),
        width: 1.6,
        height: Math.min(2.3, ceilH - 0.2),
        sillHeight: 0,
        isOpen: true,
        openAngleDeg: 85,
        hingeSide: 'left',
        frameMaterial: 'metal-charcoal',
        leafMaterial: 'glass-clear',
      });
    }

    for (let i = 0; i < westPlaced.length - 1; i++) {
      const frontR = westPlaced[i].room;
      const backR = westPlaced[i + 1].room;
      const partZ = frontR.bounds.z;
      const partWall: WallConfig = {
        id: `wall-${tag}-west-part-${i}`,
        name: `${frontR.name} / ${backR.name} Wall`,
        floorId,
        start: [minX, partZ],
        end: [spineX, partZ],
        thickness: intT,
        height: ceilH,
        isExterior: false,
        material: palette.interiorWall,
      };
      walls.push(partWall);
      const useArch =
        frontR.category === 'living' &&
        (backR.category === 'kitchen' || backR.category === 'dining');
      openings.push({
        id: `open-${tag}-west-part-${i}`,
        name: useArch ? `${frontR.name}–${backR.name} Archway` : `${backR.name} Door`,
        wallId: partWall.id,
        kind: useArch ? 'archway' : 'door',
        offset: clampOffset(westW * 0.62, useArch ? 1.9 : 0.96, westW),
        width: useArch ? Math.min(1.9, westW * 0.44) : 0.96,
        height: useArch ? Math.min(2.45, ceilH - 0.3) : 2.1,
        sillHeight: 0,
        isOpen: true,
        openAngleDeg: 85,
        hingeSide: 'left',
      });
    }
  };

  buildLWalls('floor-ground', groundCeil, groundWest, groundEast);
  if (isTwoStorey) {
    buildLWalls('floor-first', firstCeil, upperWest, upperEast);
    addStairwellAndBalconyGuards(
      walls,
      cutoutX,
      cutoutZ,
      cutoutW,
      cutoutD,
      minX,
      spineX,
      maxZ,
      balconyDepth
    );
  }

  const { fixtures, furniture } = populateRoomFixturesAndFurniture(rooms, floors);
  const frontDoor = openings.find((o) => o.id === 'open-front-door');
  const doorWorldX = frontDoor ? minX + frontDoor.offset : minX + westW * 0.5;

  const courtyardPatio: SlabRect = {
    id: 'courtyard-patio',
    x: spineX + 0.15,
    z: courtyZ + 0.1,
    width: Math.max(1.5, eastW - 0.2),
    depth: Math.max(1.5, courtyardDepth - 0.2),
  };

  return {
    id: `proj-lcourt-${Date.now().toString(36)}`,
    name: `${input.projectName.trim() || 'Residence'} (L-Courtyard)`,
    description: `L-shaped ${input.floorCount}-storey courtyard design (${houseW.toFixed(1)}m × ${westD.toFixed(1)}m).`,
    version: 2,
    units: input.units,
    updatedAt: new Date().toISOString(),
    plot: {
      width: plotWidth,
      length: plotLength,
      orientationDeg: input.orientationDeg,
      groundElevation: 0,
      foundationHeight: plinthH,
    },
    floors,
    rooms,
    walls,
    openings,
    stairs,
    furniture,
    fixtures,
    exterior: buildExteriorSite(
      plotWidth,
      plotLength,
      maxZ,
      doorWorldX,
      palette,
      courtyardPatio
    ),
    spawnPoint: [doorWorldX, 0, Math.min(plotLength / 2 - 1.2, maxZ + 2.6)],
    spawnYaw: 0,
  };
}

function buildOpenPavilionHouse(ctx: InternalGenContext): ProjectSchema {
  const {
    input,
    palette,
    extWallMat,
    plotWidth,
    plotLength,
    extT,
    intT,
    plinthH,
    slabT,
    groundElev,
    groundCeil,
    firstElev,
    firstCeil,
    groundReqs,
    upperReqs,
    isTwoStorey,
    balconyDepth,
  } = ctx;

  // Front social strip (Living + Kitchen/Dining left-to-right full width); Rear strip (Bath/Bedrooms) + East Staircase Alcove
  const socialReqs = groundReqs.filter(
    (r) => r.category === 'living' || r.category === 'kitchen' || r.category === 'dining'
  );
  const rearReqs = groundReqs.filter(
    (r) =>
      r.category !== 'living' &&
      r.category !== 'kitchen' &&
      r.category !== 'dining' &&
      r.category !== 'hallway'
  );
  if (socialReqs.length === 0 && rearReqs.length > 0) {
    socialReqs.push(rearReqs.shift()!);
  }

  const maxHouseW = Math.max(7.8, plotWidth - 2.4);
  const maxHouseD = Math.max(8.2, plotLength - 5.2 - balconyDepth);

  const desiredFrontW = Math.max(
    8.2,
    socialReqs.reduce((s, r) => s + r.targetWidth, 0)
  );
  const desiredRearW = Math.max(
    7.6,
    rearReqs.reduce((s, r) => s + r.targetWidth, 0)
  );
  const houseW = Math.round(Math.min(maxHouseW, Math.max(desiredFrontW, desiredRearW)) * 20) / 20;

  const frontD = Math.max(4.0, ...socialReqs.map((r) => r.targetDepth));
  const rearD = rearReqs.length > 0 ? Math.max(3.8, ...rearReqs.map((r) => r.targetDepth)) : 0;
  const rawD = Math.max(8.2, frontD + rearD);
  const houseD = Math.round(Math.min(maxHouseD, rawD) * 20) / 20;

  const actualFrontD =
    rearReqs.length > 0
      ? Math.round(Math.max(3.8, houseD * (frontD / (frontD + rearD))) * 20) / 20
      : houseD;
  const actualRearD = houseD - actualFrontD;

  const minX = -houseW / 2;
  const maxX = houseW / 2;
  const minZ = -houseD / 2 - (balconyDepth > 0 ? 0.3 : 0);
  const maxZ = minZ + houseD;
  const midZ = maxZ - actualFrontD;

  const floors: FloorConfig[] = [
    {
      id: 'floor-ground',
      name: 'Ground Floor',
      levelIndex: 0,
      elevation: groundElev,
      ceilingHeight: groundCeil,
      slabThickness: slabT,
      slabs: [
        {
          id: 'slab-ground-main',
          x: minX,
          z: minZ,
          width: houseW,
          depth: houseD,
          material: palette.plazaPaver,
        },
      ],
      cutouts: [],
    },
  ];

  const stairs: StairConfig[] = [];
  let cutoutX = maxX - 1.65;
  let cutoutZ = minZ + 0.4;
  let cutoutW = 1.54;
  let cutoutD = Math.max(3.2, actualRearD - 0.6);

  if (isTwoStorey) {
    const totalRise = firstElev - groundElev;
    const stepCount = Math.max(12, Math.round(totalRise / 0.195));
    const totalRun = Math.min(Math.max(3.0, houseD - 2.2), stepCount * 0.26);
    const stairStartZ = maxZ - 1.1;
    const stairCenterX = maxX - 0.88;

    cutoutW = 1.54;
    cutoutX = maxX - cutoutW - 0.11;
    cutoutZ = stairStartZ - totalRun - 0.16;
    cutoutD = totalRun + 0.32;

    stairs.push({
      id: 'stair-main',
      name: 'Main Oak Staircase',
      fromFloorId: 'floor-ground',
      toFloorId: 'floor-first',
      start: [stairCenterX, stairStartZ],
      direction: [0, -1],
      width: 1.24,
      totalRise,
      totalRun,
      stepCount,
      hasHandrails: true,
      treadMaterial: 'wood-oak',
      stringerMaterial: 'metal-charcoal',
    });

    const firstSlabs: SlabRect[] = [
      {
        id: 'slab-first-main',
        x: minX,
        z: minZ,
        width: houseW,
        depth: houseD,
        material: palette.frame,
      },
    ];
    if (balconyDepth > 0) {
      firstSlabs.push({
        id: 'slab-first-balcony',
        x: minX,
        z: maxZ,
        width: houseW,
        depth: balconyDepth,
        material: palette.frame,
      });
    }

    floors.push({
      id: 'floor-first',
      name: 'First Floor',
      levelIndex: 1,
      elevation: firstElev,
      ceilingHeight: firstCeil,
      slabThickness: slabT,
      slabs: firstSlabs,
      cutouts: [
        {
          id: 'cutout-stairwell',
          x: cutoutX,
          z: cutoutZ,
          width: cutoutW,
          depth: cutoutD,
        },
      ],
    });
  }

  // Ground Front Open Pavilion + dedicated East Staircase Zone when 2-storey
  const stairZoneW = isTwoStorey ? 1.95 : 0;
  const usableMaxX = maxX - stairZoneW;
  const frontRooms = packStripLeftToRight(
    socialReqs,
    'floor-ground',
    'front',
    minX,
    usableMaxX,
    midZ,
    actualFrontD
  );

  const rearRooms =
    rearReqs.length > 0
      ? packStripLeftToRight(
          rearReqs,
          'floor-ground',
          'east',
          minX,
          usableMaxX,
          minZ,
          actualRearD
        )
      : [];

  const stairZoneRoom: PlacedRoom[] = isTwoStorey
    ? [
        {
          req: {
            id: 'auto-stair-hall',
            name: 'Staircase Hall',
            category: 'hallway',
            targetWidth: stairZoneW,
            targetDepth: houseD,
            floorPreference: 'ground',
          },
          bay: 'east',
          room: {
            id: 'room-floor-ground-stair-zone',
            name: 'Staircase Hall',
            floorId: 'floor-ground',
            category: 'hallway',
            bounds: { x: usableMaxX, z: minZ, width: stairZoneW, depth: houseD },
            floorMaterial: palette.plazaPaver,
            lightOn: true,
            lightIntensity: 1.1,
          },
        },
      ]
    : [];

  // Upper Floor: West bay = user upper rooms; East bay = Upper Landing over stairwell
  const upperWestW = houseW * 0.62;
  const upperEastW = houseW - upperWestW;
  const upperSpineX = minX + upperWestW;

  const upperWest = isTwoStorey
    ? packBayFrontToBack(
        upperReqs,
        'floor-first',
        'west',
        minX,
        upperWestW,
        minZ,
        maxZ
      )
    : [];
  const upperEast: PlacedRoom[] = isTwoStorey
    ? [
        {
          req: {
            id: 'auto-landing',
            name: 'Upper Landing',
            category: 'hallway',
            targetWidth: upperEastW,
            targetDepth: houseD,
            floorPreference: 'upper',
          },
          bay: 'east',
          room: {
            id: 'room-floor-first-landing',
            name: 'Upper Landing',
            floorId: 'floor-first',
            category: 'hallway',
            bounds: { x: upperSpineX, z: minZ, width: upperEastW, depth: houseD },
            floorMaterial: 'wood-oak',
            lightOn: true,
            lightIntensity: 1.05,
          },
        },
      ]
    : [];

  const rooms: RoomConfig[] = [
    ...frontRooms.map((p) => p.room),
    ...rearRooms.map((p) => p.room),
    ...stairZoneRoom.map((p) => p.room),
    ...upperWest.map((p) => p.room),
    ...upperEast.map((p) => p.room),
  ];

  if (isTwoStorey && balconyDepth > 0) {
    rooms.push({
      id: 'room-balcony',
      name: 'Front Balcony',
      floorId: 'floor-first',
      category: 'balcony',
      bounds: { x: minX, z: maxZ, width: houseW, depth: balconyDepth },
      floorMaterial: palette.plazaPaver,
      lightOn: false,
      lightIntensity: 0.6,
    });
  }

  const walls: WallConfig[] = [];
  const openings: OpeningConfig[] = [];

  // Ground Perimeter
  const gSouth: WallConfig = {
    id: 'wall-g-south',
    name: 'Ground Pavilion Facade',
    floorId: 'floor-ground',
    start: [minX, maxZ],
    end: [maxX, maxZ],
    thickness: extT,
    height: groundCeil,
    isExterior: true,
    material: extWallMat,
  };
  walls.push(
    gSouth,
    {
      id: 'wall-g-north',
      name: 'Ground North Rear',
      floorId: 'floor-ground',
      start: [minX, minZ],
      end: [maxX, minZ],
      thickness: extT,
      height: groundCeil,
      isExterior: true,
      material: palette.frame,
    },
    {
      id: 'wall-g-west',
      name: 'Ground West Wall',
      floorId: 'floor-ground',
      start: [minX, minZ],
      end: [minX, maxZ],
      thickness: extT,
      height: groundCeil,
      isExterior: true,
      material: extWallMat,
    },
    {
      id: 'wall-g-east',
      name: 'Ground East Wall',
      floorId: 'floor-ground',
      start: [maxX, minZ],
      end: [maxX, maxZ],
      thickness: extT,
      height: groundCeil,
      isExterior: true,
      material: palette.frame,
    }
  );

  openings.push(
    {
      id: 'open-front-door',
      name: 'Main Entrance Door',
      wallId: gSouth.id,
      kind: 'door',
      offset: clampOffset(houseW * 0.42, 1.2, houseW),
      width: 1.2,
      height: Math.min(2.35, groundCeil - 0.15),
      sillHeight: 0,
      isOpen: true,
      openAngleDeg: 85,
      hingeSide: 'left',
      frameMaterial: 'metal-charcoal',
      leafMaterial: 'wood-walnut',
    },
    {
      id: 'open-g-pavilion-glass',
      name: 'Pavilion Glass Slider',
      wallId: gSouth.id,
      kind: 'window',
      offset: clampOffset(houseW * 0.18, 2.2, houseW * 0.36),
      width: Math.min(2.2, houseW * 0.25),
      height: Math.min(2.35, groundCeil - 0.25),
      sillHeight: 0.05,
      isOpen: true,
    }
  );

  // Horizontal partition between front pavilion and rear wing (stops before East staircase zone)
  if (rearRooms.length > 0) {
    const splitSpan = usableMaxX - minX;
    const partMid: WallConfig = {
      id: 'wall-g-pavilion-split',
      name: 'Pavilion / Rear Partition',
      floorId: 'floor-ground',
      start: [minX, midZ],
      end: [usableMaxX, midZ],
      thickness: intT,
      height: groundCeil,
      isExterior: false,
      material: palette.interiorWall,
    };
    walls.push(partMid);

    rearRooms.forEach((pr, idx) => {
      const midRx = pr.room.bounds.x + pr.room.bounds.width * 0.5;
      openings.push({
        id: `open-g-rear-entry-${idx}`,
        name: `${pr.room.name} Door`,
        wallId: partMid.id,
        kind: 'door',
        offset: clampOffset(midRx - minX, 0.96, splitSpan),
        width: 0.96,
        height: 2.1,
        sillHeight: 0,
        isOpen: true,
        openAngleDeg: 85,
        hingeSide: 'left',
      });
    });

    // Vertical dividers between rear rooms
    for (let i = 0; i < rearRooms.length - 1; i++) {
      const leftR = rearRooms[i].room;
      const divX = leftR.bounds.x + leftR.bounds.width;
      walls.push({
        id: `wall-g-rear-div-${i}`,
        name: `${leftR.name} Divider`,
        floorId: 'floor-ground',
        start: [divX, minZ],
        end: [divX, midZ],
        thickness: intT,
        height: groundCeil,
        isExterior: false,
        material: palette.interiorWall,
      });
    }
  }

  // First Floor walls
  if (isTwoStorey) {
    const fSouth: WallConfig = {
      id: 'wall-f-south',
      name: 'First South Facade',
      floorId: 'floor-first',
      start: [minX, maxZ],
      end: [maxX, maxZ],
      thickness: extT,
      height: firstCeil,
      isExterior: true,
      material: extWallMat,
    };
    const fSpine: WallConfig = {
      id: 'wall-f-spine',
      name: 'First Spine Partition',
      floorId: 'floor-first',
      start: [upperSpineX, minZ],
      end: [upperSpineX, maxZ],
      thickness: intT,
      height: firstCeil,
      isExterior: false,
      material: palette.interiorWall,
    };
    walls.push(
      fSouth,
      fSpine,
      {
        id: 'wall-f-north',
        name: 'First North Rear',
        floorId: 'floor-first',
        start: [minX, minZ],
        end: [maxX, minZ],
        thickness: extT,
        height: firstCeil,
        isExterior: true,
        material: palette.frame,
      },
      {
        id: 'wall-f-west',
        name: 'First West Wall',
        floorId: 'floor-first',
        start: [minX, minZ],
        end: [minX, maxZ],
        thickness: extT,
        height: firstCeil,
        isExterior: true,
        material: extWallMat,
      },
      {
        id: 'wall-f-east',
        name: 'First East Wall',
        floorId: 'floor-first',
        start: [maxX, minZ],
        end: [maxX, maxZ],
        thickness: extT,
        height: firstCeil,
        isExterior: true,
        material: palette.frame,
      }
    );

    if (balconyDepth > 0) {
      openings.push({
        id: 'open-balcony-bed-door',
        name: 'Balcony Glass Door',
        wallId: fSouth.id,
        kind: 'door',
        offset: clampOffset(upperWestW * 0.5, 1.8, houseW),
        width: 1.8,
        height: Math.min(2.35, firstCeil - 0.2),
        sillHeight: 0,
        isOpen: true,
        openAngleDeg: 85,
        hingeSide: 'left',
        frameMaterial: 'metal-charcoal',
        leafMaterial: 'glass-clear',
      });
    }

    upperWest.forEach((p, idx) => {
      const midZ = p.room.bounds.z + p.room.bounds.depth / 2;
      openings.push({
        id: `open-f-spine-door-${idx}`,
        name: `${p.room.name} Door`,
        wallId: fSpine.id,
        kind: 'door',
        offset: clampOffset(midZ - minZ, 0.96, houseD),
        width: 0.96,
        height: 2.1,
        sillHeight: 0,
        isOpen: true,
        openAngleDeg: 85,
        hingeSide: 'left',
      });
    });

    for (let i = 0; i < upperWest.length - 1; i++) {
      const frontR = upperWest[i].room;
      const backR = upperWest[i + 1].room;
      const partZ = frontR.bounds.z;
      walls.push({
        id: `wall-f-west-part-${i}`,
        name: `${frontR.name} / ${backR.name} Wall`,
        floorId: 'floor-first',
        start: [minX, partZ],
        end: [upperSpineX, partZ],
        thickness: intT,
        height: firstCeil,
        isExterior: false,
        material: palette.interiorWall,
      });
    }

    addStairwellAndBalconyGuards(
      walls,
      cutoutX,
      cutoutZ,
      cutoutW,
      cutoutD,
      minX,
      maxX,
      maxZ,
      balconyDepth
    );
  }

  const { fixtures, furniture } = populateRoomFixturesAndFurniture(rooms, floors);
  const frontDoor = openings.find((o) => o.id === 'open-front-door');
  const doorWorldX = frontDoor ? minX + frontDoor.offset : 0;

  return {
    id: `proj-pavilion-${Date.now().toString(36)}`,
    name: `${input.projectName.trim() || 'Residence'} (Open Pavilion)`,
    description: `Open-plan pavilion ${input.floorCount}-storey layout (${houseW.toFixed(1)}m × ${houseD.toFixed(1)}m).`,
    version: 2,
    units: input.units,
    updatedAt: new Date().toISOString(),
    plot: {
      width: plotWidth,
      length: plotLength,
      orientationDeg: input.orientationDeg,
      groundElevation: 0,
      foundationHeight: plinthH,
    },
    floors,
    rooms,
    walls,
    openings,
    stairs,
    furniture,
    fixtures,
    exterior: buildExteriorSite(plotWidth, plotLength, maxZ, doorWorldX, palette),
    spawnPoint: [doorWorldX, 0, Math.min(plotLength / 2 - 1.2, maxZ + 2.6)],
    spawnYaw: 0,
  };
}

function buildCentralAtriumHouse(ctx: InternalGenContext): ProjectSchema {
  const {
    input,
    palette,
    extWallMat,
    plotWidth,
    plotLength,
    extT,
    intT,
    plinthH,
    slabT,
    groundElev,
    groundCeil,
    firstElev,
    firstCeil,
    groundReqs,
    upperReqs,
    isTwoStorey,
    balconyDepth,
  } = ctx;

  // 3-Zone layout: West Wing (Social), Central Gallery (Entrance + Staircase), East Wing (Private/Bath)
  const groundWestReqs = groundReqs.filter(
    (r) => r.category === 'living' || r.category === 'kitchen' || r.category === 'dining'
  );
  const groundEastReqs = groundReqs.filter(
    (r) =>
      r.category !== 'living' &&
      r.category !== 'kitchen' &&
      r.category !== 'dining' &&
      r.category !== 'hallway'
  );
  if (groundWestReqs.length === 0 && groundEastReqs.length > 0) {
    groundWestReqs.push(groundEastReqs.shift()!);
  }

  const maxHouseW = Math.max(8.6, plotWidth - 2.2);
  const maxHouseD = Math.max(7.8, plotLength - 5.2 - balconyDepth);

  const galleryW = isTwoStorey ? 3.5 : 2.2;
  const rawWestW = Math.max(3.6, ...groundWestReqs.map((r) => r.targetWidth));
  const rawEastW =
    groundEastReqs.length > 0 || isTwoStorey
      ? Math.max(3.2, ...groundEastReqs.map((r) => r.targetWidth))
      : 0;

  const wingBudget = Math.max(5.5, maxHouseW - galleryW);
  const wScale =
    rawWestW + rawEastW > wingBudget ? wingBudget / (rawWestW + rawEastW) : 1;
  const westW = Math.round(rawWestW * wScale * 20) / 20;
  const eastW = rawEastW > 0 ? Math.round(rawEastW * wScale * 20) / 20 : 0;
  const houseW = westW + galleryW + eastW;

  const groundWestD = groundWestReqs.reduce((s, r) => s + r.targetDepth, 0);
  const groundEastD = groundEastReqs.reduce((s, r) => s + r.targetDepth, 0);
  const upperWestD = isTwoStorey
    ? upperReqs.reduce((s, r) => s + r.targetDepth, 0)
    : 0;
  const houseD = Math.round(
    Math.min(maxHouseD, Math.max(8.0, groundWestD, groundEastD, upperWestD)) * 20
  ) / 20;

  const minX = -houseW / 2;
  const maxX = houseW / 2;
  const galX0 = minX + westW;
  const galX1 = galX0 + galleryW;
  const minZ = -houseD / 2 - (balconyDepth > 0 ? 0.3 : 0);
  const maxZ = minZ + houseD;

  const floors: FloorConfig[] = [
    {
      id: 'floor-ground',
      name: 'Ground Floor',
      levelIndex: 0,
      elevation: groundElev,
      ceilingHeight: groundCeil,
      slabThickness: slabT,
      slabs: [
        {
          id: 'slab-ground-main',
          x: minX,
          z: minZ,
          width: houseW,
          depth: houseD,
          material: palette.plazaPaver,
        },
      ],
      cutouts: [],
    },
  ];

  const stairs: StairConfig[] = [];
  const stairCenterX = (galX0 + galX1) * 0.5;
  const cutoutW = 1.36;
  const cutoutX = stairCenterX - cutoutW * 0.5;
  let cutoutZ = minZ + 1.4;
  let cutoutD = 4.2;

  if (isTwoStorey) {
    const totalRise = firstElev - groundElev;
    const stepCount = Math.max(12, Math.round(totalRise / 0.195));
    const totalRun = Math.min(Math.max(2.8, houseD - 2.6), stepCount * 0.26);
    const stairStartZ = maxZ - 1.35;

    cutoutZ = stairStartZ - totalRun - 0.16;
    cutoutD = totalRun + 0.32;

    stairs.push({
      id: 'stair-main',
      name: 'Central Gallery Staircase',
      fromFloorId: 'floor-ground',
      toFloorId: 'floor-first',
      start: [stairCenterX, stairStartZ],
      direction: [0, -1],
      width: 1.12,
      totalRise,
      totalRun,
      stepCount,
      hasHandrails: true,
      treadMaterial: 'wood-oak',
      stringerMaterial: 'metal-charcoal',
    });

    const firstSlabs: SlabRect[] = [
      {
        id: 'slab-first-main',
        x: minX,
        z: minZ,
        width: houseW,
        depth: houseD,
        material: palette.frame,
      },
    ];
    if (balconyDepth > 0) {
      firstSlabs.push({
        id: 'slab-first-balcony',
        x: minX,
        z: maxZ,
        width: houseW,
        depth: balconyDepth,
        material: palette.frame,
      });
    }

    floors.push({
      id: 'floor-first',
      name: 'First Floor',
      levelIndex: 1,
      elevation: firstElev,
      ceilingHeight: firstCeil,
      slabThickness: slabT,
      slabs: firstSlabs,
      cutouts: [
        {
          id: 'cutout-stairwell',
          x: cutoutX,
          z: cutoutZ,
          width: cutoutW,
          depth: cutoutD,
        },
      ],
    });
  }

  const groundWest = packBayFrontToBack(
    groundWestReqs,
    'floor-ground',
    'west',
    minX,
    westW,
    minZ,
    maxZ
  );
  const groundGallery: RoomConfig = {
    id: 'room-floor-ground-gallery',
    name: 'Central Gallery',
    floorId: 'floor-ground',
    category: 'hallway',
    bounds: { x: galX0, z: minZ, width: galleryW, depth: houseD },
    floorMaterial: palette.plazaPaver,
    lightOn: true,
    lightIntensity: 1.15,
  };
  const groundEast =
    groundEastReqs.length > 0 && eastW > 0
      ? packBayFrontToBack(
          groundEastReqs,
          'floor-ground',
          'east',
          galX1,
          eastW,
          minZ,
          maxZ
        )
      : [];

  // Split upperReqs across upperWest & upperEast if >= 2 rooms so both upper wings are used!
  const upperWestReqs = isTwoStorey
    ? upperReqs.filter((_, idx) => idx % 2 === 0 || eastW === 0)
    : [];
  const upperEastReqs = isTwoStorey && eastW > 0
    ? upperReqs.filter((_, idx) => idx % 2 === 1)
    : [];

  const upperWest = isTwoStorey
    ? packBayFrontToBack(
        upperWestReqs,
        'floor-first',
        'west',
        minX,
        westW,
        minZ,
        maxZ
      )
    : [];
  const upperGallery: RoomConfig[] = isTwoStorey
    ? [
        {
          id: 'room-floor-first-gallery',
          name: 'Upper Gallery',
          floorId: 'floor-first',
          category: 'hallway',
          bounds: { x: galX0, z: minZ, width: galleryW, depth: houseD },
          floorMaterial: 'wood-oak',
          lightOn: true,
          lightIntensity: 1.1,
        },
      ]
    : [];
  const upperEast =
    isTwoStorey && upperEastReqs.length > 0
      ? packBayFrontToBack(
          upperEastReqs,
          'floor-first',
          'east',
          galX1,
          eastW,
          minZ,
          maxZ
        )
      : [];

  const rooms: RoomConfig[] = [
    ...groundWest.map((p) => p.room),
    groundGallery,
    ...groundEast.map((p) => p.room),
    ...upperWest.map((p) => p.room),
    ...upperGallery,
    ...upperEast.map((p) => p.room),
  ];

  if (isTwoStorey && balconyDepth > 0) {
    rooms.push({
      id: 'room-balcony',
      name: 'Front Balcony',
      floorId: 'floor-first',
      category: 'balcony',
      bounds: { x: minX, z: maxZ, width: houseW, depth: balconyDepth },
      floorMaterial: palette.plazaPaver,
      lightOn: false,
      lightIntensity: 0.6,
    });
  }

  const walls: WallConfig[] = [];
  const openings: OpeningConfig[] = [];

  const buildAtriumShell = (
    floorId: string,
    ceilH: number,
    wPlaced: PlacedRoom[],
    ePlaced: PlacedRoom[]
  ) => {
    const isGround = floorId === 'floor-ground';
    const tag = isGround ? 'g' : 'f';

    const wSouth: WallConfig = {
      id: `wall-${tag}-south`,
      name: `${isGround ? 'Ground' : 'First'} South Facade`,
      floorId,
      start: [minX, maxZ],
      end: [maxX, maxZ],
      thickness: extT,
      height: ceilH,
      isExterior: true,
      material: extWallMat,
    };
    const wGalLeft: WallConfig = {
      id: `wall-${tag}-gal-west`,
      name: `${isGround ? 'Ground' : 'First'} Gallery West Wall`,
      floorId,
      start: [galX0, minZ],
      end: [galX0, maxZ],
      thickness: intT,
      height: ceilH,
      isExterior: false,
      material: palette.interiorWall,
    };
    walls.push(
      wSouth,
      wGalLeft,
      {
        id: `wall-${tag}-north`,
        name: `${isGround ? 'Ground' : 'First'} North Rear`,
        floorId,
        start: [minX, minZ],
        end: [maxX, minZ],
        thickness: extT,
        height: ceilH,
        isExterior: true,
        material: palette.frame,
      },
      {
        id: `wall-${tag}-west`,
        name: `${isGround ? 'Ground' : 'First'} West Wall`,
        floorId,
        start: [minX, minZ],
        end: [minX, maxZ],
        thickness: extT,
        height: ceilH,
        isExterior: true,
        material: extWallMat,
      },
      {
        id: `wall-${tag}-east`,
        name: `${isGround ? 'Ground' : 'First'} East Wall`,
        floorId,
        start: [maxX, minZ],
        end: [maxX, maxZ],
        thickness: extT,
        height: ceilH,
        isExterior: true,
        material: palette.frame,
      }
    );

    if (isGround) {
      openings.push({
        id: 'open-front-door',
        name: 'Gallery Main Entrance',
        wallId: wSouth.id,
        kind: 'door',
        offset: clampOffset(westW + galleryW * 0.5, 1.2, houseW),
        width: 1.2,
        height: Math.min(2.35, ceilH - 0.15),
        sillHeight: 0,
        isOpen: true,
        openAngleDeg: 85,
        hingeSide: 'left',
        frameMaterial: 'metal-charcoal',
        leafMaterial: 'wood-walnut',
      });
    } else if (balconyDepth > 0) {
      openings.push({
        id: 'open-balcony-bed-door',
        name: 'Gallery Balcony Door',
        wallId: wSouth.id,
        kind: 'door',
        offset: clampOffset(westW + galleryW * 0.5, 1.35, houseW),
        width: 1.35,
        height: Math.min(2.35, ceilH - 0.2),
        sillHeight: 0,
        isOpen: true,
        openAngleDeg: 85,
        hingeSide: 'left',
        frameMaterial: 'metal-charcoal',
        leafMaterial: 'glass-clear',
      });
    }

    // Connect West wing rooms directly to Central Gallery
    wPlaced.forEach((p, idx) => {
      const midZ = p.room.bounds.z + p.room.bounds.depth / 2;
      const isLiving = p.room.category === 'living';
      openings.push({
        id: `open-${tag}-gal-w-${idx}`,
        name: isLiving ? `${p.room.name} Archway` : `${p.room.name} Door`,
        wallId: wGalLeft.id,
        kind: isLiving ? 'archway' : 'door',
        offset: clampOffset(midZ - minZ, isLiving ? 1.9 : 0.96, houseD),
        width: isLiving ? 1.9 : 0.96,
        height: isLiving ? Math.min(2.45, ceilH - 0.3) : 2.1,
        sillHeight: 0,
        isOpen: true,
        openAngleDeg: 85,
        hingeSide: 'left',
      });
    });

    if (eastW > 0 && ePlaced.length > 0) {
      const wGalRight: WallConfig = {
        id: `wall-${tag}-gal-east`,
        name: `${isGround ? 'Ground' : 'First'} Gallery East Wall`,
        floorId,
        start: [galX1, minZ],
        end: [galX1, maxZ],
        thickness: intT,
        height: ceilH,
        isExterior: false,
        material: palette.interiorWall,
      };
      walls.push(wGalRight);
      ePlaced.forEach((p, idx) => {
        const midZ = p.room.bounds.z + p.room.bounds.depth / 2;
        openings.push({
          id: `open-${tag}-gal-e-${idx}`,
          name: `${p.room.name} Door`,
          wallId: wGalRight.id,
          kind: 'door',
          offset: clampOffset(midZ - minZ, 0.96, houseD),
          width: 0.96,
          height: 2.1,
          sillHeight: 0,
          isOpen: true,
          openAngleDeg: 85,
          hingeSide: 'right',
        });
      });
    }

    for (let i = 0; i < wPlaced.length - 1; i++) {
      const frontR = wPlaced[i].room;
      const backR = wPlaced[i + 1].room;
      walls.push({
        id: `wall-${tag}-west-part-${i}`,
        name: `${frontR.name} / ${backR.name} Wall`,
        floorId,
        start: [minX, frontR.bounds.z],
        end: [galX0, frontR.bounds.z],
        thickness: intT,
        height: ceilH,
        isExterior: false,
        material: palette.interiorWall,
      });
    }
    for (let i = 0; i < ePlaced.length - 1; i++) {
      const frontR = ePlaced[i].room;
      const backR = ePlaced[i + 1].room;
      walls.push({
        id: `wall-${tag}-east-part-${i}`,
        name: `${frontR.name} / ${backR.name} Wall`,
        floorId,
        start: [galX1, frontR.bounds.z],
        end: [maxX, frontR.bounds.z],
        thickness: intT,
        height: ceilH,
        isExterior: false,
        material: palette.interiorWall,
      });
    }
  };

  buildAtriumShell('floor-ground', groundCeil, groundWest, groundEast);
  if (isTwoStorey) {
    buildAtriumShell('floor-first', firstCeil, upperWest, upperEast);
    addStairwellAndBalconyGuards(
      walls,
      cutoutX,
      cutoutZ,
      cutoutW,
      cutoutD,
      minX,
      maxX,
      maxZ,
      balconyDepth
    );
  }

  const { fixtures, furniture } = populateRoomFixturesAndFurniture(rooms, floors);
  const frontDoor = openings.find((o) => o.id === 'open-front-door');
  const doorWorldX = frontDoor ? minX + frontDoor.offset : 0;

  return {
    id: `proj-atrium-${Date.now().toString(36)}`,
    name: `${input.projectName.trim() || 'Residence'} (Central Gallery)`,
    description: `Central gallery split ${input.floorCount}-storey layout (${houseW.toFixed(1)}m × ${houseD.toFixed(1)}m).`,
    version: 2,
    units: input.units,
    updatedAt: new Date().toISOString(),
    plot: {
      width: plotWidth,
      length: plotLength,
      orientationDeg: input.orientationDeg,
      groundElevation: 0,
      foundationHeight: plinthH,
    },
    floors,
    rooms,
    walls,
    openings,
    stairs,
    furniture,
    fixtures,
    exterior: buildExteriorSite(plotWidth, plotLength, maxZ, doorWorldX, palette),
    spawnPoint: [doorWorldX, 0, Math.min(plotLength / 2 - 1.2, maxZ + 2.6)],
    spawnYaw: 0,
  };
}

function addStairwellAndBalconyGuards(
  walls: WallConfig[],
  cutoutX: number,
  cutoutZ: number,
  cutoutW: number,
  cutoutD: number,
  balX0: number,
  balX1: number,
  maxZ: number,
  balconyDepth: number
) {
  walls.push(
    {
      id: 'wall-stairwell-guard-w',
      name: 'Stairwell West Guardrail',
      floorId: 'floor-first',
      start: [cutoutX, cutoutZ],
      end: [cutoutX, cutoutZ + cutoutD],
      thickness: 0.1,
      height: 1.0,
      isExterior: false,
      material: 'metal-charcoal',
    },
    {
      id: 'wall-stairwell-guard-s',
      name: 'Stairwell South Guardrail',
      floorId: 'floor-first',
      start: [cutoutX, cutoutZ + cutoutD],
      end: [cutoutX + cutoutW, cutoutZ + cutoutD],
      thickness: 0.1,
      height: 1.0,
      isExterior: false,
      material: 'metal-charcoal',
    }
  );

  if (balconyDepth > 0) {
    const balZ1 = maxZ + balconyDepth - 0.05;
    walls.push(
      {
        id: 'wall-balcony-south',
        name: 'Balcony South Railing',
        floorId: 'floor-first',
        start: [balX0, balZ1],
        end: [balX1, balZ1],
        thickness: 0.04,
        height: ARCHITECTURAL_DEFAULTS.parapetHeight,
        isExterior: true,
        material: 'glass-clear',
      },
      {
        id: 'wall-balcony-west',
        name: 'Balcony West Railing',
        floorId: 'floor-first',
        start: [balX0 + 0.02, maxZ],
        end: [balX0 + 0.02, balZ1],
        thickness: 0.04,
        height: ARCHITECTURAL_DEFAULTS.parapetHeight,
        isExterior: true,
        material: 'glass-clear',
      },
      {
        id: 'wall-balcony-east',
        name: 'Balcony East Railing',
        floorId: 'floor-first',
        start: [balX1 - 0.02, maxZ],
        end: [balX1 - 0.02, balZ1],
        thickness: 0.04,
        height: ARCHITECTURAL_DEFAULTS.parapetHeight,
        isExterior: true,
        material: 'glass-clear',
      }
    );
  }
}

/**
 * Generates all 4 distinct structural layout options for the user's plot and room requirements.
 */
export function generateHouseStructureOptions(
  input: HouseGeneratorInput
): HouseStructureOption[] {
  return STRUCTURE_ARCHETYPES.map((arch) => {
    const project = generateProceduralHouse({ ...input, archetype: arch.id });
    const builtUpAreaSqM = project.rooms.reduce((sum, r) => {
      const area = r.bounds.width * r.bounds.depth;
      return sum + (r.category === 'balcony' || r.category === 'terrace' ? area * 0.5 : area);
    }, 0);
    const groundRooms = project.rooms.filter((r) => r.floorId === 'floor-ground');
    const minX = Math.min(...groundRooms.map((r) => r.bounds.x));
    const maxX = Math.max(...groundRooms.map((r) => r.bounds.x + r.bounds.width));
    const minZ = Math.min(...groundRooms.map((r) => r.bounds.z));
    const maxZ = Math.max(...groundRooms.map((r) => r.bounds.z + r.bounds.depth));

    return {
      archetype: arch.id,
      title: arch.title,
      tagline: arch.tagline,
      highlights: arch.highlights,
      builtUpAreaSqM: Number(builtUpAreaSqM.toFixed(1)),
      footprintLabel: `${(maxX - minX).toFixed(1)}m × ${(maxZ - minZ).toFixed(1)}m`,
      project,
    };
  });
}
