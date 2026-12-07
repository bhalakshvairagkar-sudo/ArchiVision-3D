import { wallLength } from '@/engine/schema/validate';
import type { FurnitureItem, MaterialId, ProjectSchema } from '@/engine/schema/types';

export type FinishQualityTier = 'economy' | 'standard' | 'premium' | 'luxury';
export type CostRegionCode = 'IN' | 'US' | 'UK' | 'EU';

export interface RegionalTierIndex {
  id: string;
  label: string;
  multiplier: number;
}

export interface CostRegionConfig {
  code: CostRegionCode;
  name: string;
  currencySymbol: string;
  currencyCode: string;
  sourceName: string;
  sourceSummary: string;
  /** Baseline turnkey hard construction benchmarks per sq ft (national tier-2 index = 1.0). */
  targetRatePerSqFt: Record<FinishQualityTier, number>;
  /** Macro resource split of hard construction cost (sum = 1.0). */
  resourceSplit: {
    materials: number;
    labour: number;
    overheads: number;
  };
  cityIndexes: RegionalTierIndex[];
}

export const COST_REGION_CONFIGS: Record<CostRegionCode, CostRegionConfig> = {
  IN: {
    code: 'IN',
    name: 'India (CPWD PAR / Turnkey RCC)',
    currencySymbol: '₹',
    currencyCode: 'INR',
    sourceName: 'CPWD Plinth Area Rates (2025–26) & Indian Residential Turnkey Benchmarks',
    sourceSummary:
      'Calibrated against CPWD baseline (~₹24,410/m² institutional RCC) and Indian private residential benchmarks (Economy ₹1,400–2,000, Standard ₹2,000–2,800, Premium ₹3,000–4,000, Luxury ₹4,000–5,500+/sq ft).',
    targetRatePerSqFt: {
      economy: 1700,
      standard: 2350,
      premium: 3400,
      luxury: 4750,
    },
    resourceSplit: {
      materials: 0.58,
      labour: 0.28,
      overheads: 0.14,
    },
    cityIndexes: [
      { id: 'in-tier1', label: 'Tier-1 Metro (Mumbai / Delhi NCR / Bengaluru)', multiplier: 1.15 },
      { id: 'in-tier2', label: 'Tier-2 City (Pune / Ahmedabad / Jaipur / Kochi)', multiplier: 1.0 },
      { id: 'in-tier3', label: 'Tier-3 / Semi-Urban Town', multiplier: 0.88 },
    ],
  },
  US: {
    code: 'US',
    name: 'United States (NAHB Residential)',
    currencySymbol: '$',
    currencyCode: 'USD',
    sourceName: 'NAHB Cost of Constructing a Home Survey & US Census Benchmarks',
    sourceSummary:
      'Calibrated to NAHB single-family hard construction data (~$162/sq ft national average; $153 spec vs $166 custom) across Site Work, Foundations, Framing, Exterior, Rough-In MEP, and Interior Finishes.',
    targetRatePerSqFt: {
      economy: 145,
      standard: 162,
      premium: 225,
      luxury: 325,
    },
    resourceSplit: {
      materials: 0.48,
      labour: 0.38,
      overheads: 0.14,
    },
    cityIndexes: [
      { id: 'us-coastal', label: 'High-Cost Coastal / Northeast Metro', multiplier: 1.25 },
      { id: 'us-national', label: 'US National Average', multiplier: 1.0 },
      { id: 'us-south', label: 'South / Midwest Market', multiplier: 0.92 },
    ],
  },
  UK: {
    code: 'UK',
    name: 'United Kingdom (BCIS Residential)',
    currencySymbol: '£',
    currencyCode: 'GBP',
    sourceName: 'RICS BCIS Private Housebuilding Indicative Benchmarks',
    sourceSummary:
      'Calibrated to UK residential new-build benchmarks (£1,750–£3,850+/m² excluding land) across substructure, masonry/timber shell, glazing, first/second-fix MEP, and finishes.',
    targetRatePerSqFt: {
      economy: 165,
      standard: 210,
      premium: 275,
      luxury: 360,
    },
    resourceSplit: {
      materials: 0.47,
      labour: 0.39,
      overheads: 0.14,
    },
    cityIndexes: [
      { id: 'uk-london', label: 'Greater London & South East', multiplier: 1.26 },
      { id: 'uk-national', label: 'UK National Average', multiplier: 1.0 },
      { id: 'uk-regional', label: 'Northern / Midlands / Regional', multiplier: 0.92 },
    ],
  },
  EU: {
    code: 'EU',
    name: 'Eurozone (Residential Turnkey)',
    currencySymbol: '€',
    currencyCode: 'EUR',
    sourceName: 'European Residential Turnkey Construction Cost Index',
    sourceSummary:
      'Calibrated to Western/Central European residential turnkey construction benchmarks (€1,650–€3,750/m²) adjusted for glazing, thermal envelope, and MEP standards.',
    targetRatePerSqFt: {
      economy: 155,
      standard: 200,
      premium: 265,
      luxury: 350,
    },
    resourceSplit: {
      materials: 0.49,
      labour: 0.37,
      overheads: 0.14,
    },
    cityIndexes: [
      { id: 'eu-capital', label: 'Major Metro / Capital Region', multiplier: 1.22 },
      { id: 'eu-central', label: 'Central European Average', multiplier: 1.0 },
      { id: 'eu-regional', label: 'Regional / Southern Market', multiplier: 0.9 },
    ],
  },
};

export interface QuantityTakeoff {
  floorCount: number;
  carpetAreaSqM: number;
  carpetAreaSqFt: number;
  balconyAreaSqM: number;
  builtUpAreaSqM: number;
  builtUpAreaSqFt: number;
  groundFootprintSqM: number;
  slabConcreteAreaSqM: number;
  slabConcreteVolCuM: number;
  exteriorWallGrossSqM: number;
  interiorWallGrossSqM: number;
  openingsGlazingSqM: number;
  exteriorWallNetSqM: number;
  interiorWallNetSqM: number;
  masonryVolCuM: number;
  plasterPaintSqM: number;
  doorCount: number;
  archwayCount: number;
  windowCount: number;
  bathroomCount: number;
  kitchenCount: number;
  stairCount: number;
  stairStepsCount: number;
  balconyRailingLenM: number;
  exteriorPavingSqM: number;
  boundaryWallLenM: number;
  fixtureCount: number;
  furnitureCount: number;
  /** Derived civil material estimates */
  rccVolumeCuM: number;
  tmtSteelKg: number;
  cementBags50Kg: number;
  sandCuM: number;
  aggregateCuM: number;
  /** Material breakdown by floor finish */
  floorFinishBreakdown: Array<{
    materialId: MaterialId;
    areaSqM: number;
    costFactor: number;
  }>;
  wallFinishCostFactor: number;
}

export interface CostStageItem {
  id: string;
  stage: string;
  scopeSummary: string;
  quantityLabel: string;
  unitRateLabel: string;
  cost: number;
  sharePercent: number;
  category: 'structural' | 'finishing' | 'mep' | 'site';
}

export interface ResearchCostEstimate {
  region: CostRegionCode;
  regionName: string;
  cityIndexLabel: string;
  tier: FinishQualityTier;
  currencySymbol: string;
  currencyCode: string;
  rateDate: string;
  takeoff: QuantityTakeoff;
  stages: CostStageItem[];
  hardConstructionCost: number;
  costPerSqFtHard: number;
  costPerSqMHard: number;
  interiorFurnishingCost: number;
  designPermitsCost: number;
  contingencyCost: number;
  contingencyPercent: number;
  includeDesignPermits: boolean;
  includeInteriorFurniture: boolean;
  grandTotalCost: number;
  costPerSqFtAllIn: number;
  resourceBreakdown: {
    materialsCost: number;
    labourCost: number;
    overheadsCost: number;
    materialsPercent: number;
    labourPercent: number;
    overheadsPercent: number;
  };
  materialQuantities: {
    cementBags50Kg: number;
    tmtSteelTonnes: number;
    sandCuM: number;
    aggregateCuM: number;
    masonryVolCuM: number;
    flooringAreaSqM: number;
    paintPlasterAreaSqM: number;
  };
  sourceCitation: {
    sourceName: string;
    sourceSummary: string;
    benchmarkRatePerSqFt: number;
    effectiveRatePerSqM: number;
  };
  notes: string[];
}

export interface ResearchCostOptions {
  region: CostRegionCode;
  cityIndexId?: string;
  tier: FinishQualityTier;
  /** Optional custom override rate per sq ft of hard built-up area (local currency). */
  customRatePerSqFt?: number;
  contingencyPercent?: number;
  includeDesignPermits?: boolean;
  includeInteriorFurniture?: boolean;
}

const SQM_TO_SQFT = 10.7639104;

function floorMaterialFactor(matId: MaterialId): number {
  switch (matId) {
    case 'marble-nero':
    case 'tile-marble':
    case 'wood-herringbone':
      return 1.38;
    case 'wood-oak':
    case 'wood-walnut':
    case 'tile-terrazzo':
      return 1.2;
    case 'paver-limestone':
    case 'tile-ceramic':
    case 'concrete-paver':
      return 1.0;
    case 'concrete-smooth':
      return 0.78;
    default:
      return 1.0;
  }
}

function wallMaterialFactor(matId: MaterialId): number {
  switch (matId) {
    case 'wood-slats-dark':
    case 'wood-walnut':
    case 'wood-soffit-cedar':
      return 1.32;
    case 'brick-terracotta':
      return 1.18;
    case 'concrete-white-frame':
      return 1.12;
    case 'stucco-warm':
    case 'stucco-slate':
      return 1.06;
    default:
      return 1.0;
  }
}

function furnitureUnitPriceUSD(kind: FurnitureItem['kind']): number {
  switch (kind) {
    case 'sofa':
      return 1350;
    case 'kitchen-counter':
      return 2400;
    case 'kitchen-island':
      return 1650;
    case 'refrigerator':
      return 1250;
    case 'bed':
      return 1150;
    case 'wardrobe':
      return 1100;
    case 'dining-table':
      return 880;
    case 'tv-console':
      return 520;
    case 'vanity':
      return 640;
    case 'shower':
      return 780;
    case 'toilet':
      return 390;
    case 'desk':
      return 480;
    case 'armchair':
      return 460;
    case 'coffee-table':
      return 340;
    case 'rug':
      return 260;
    case 'chair':
      return 180;
    case 'nightstand':
      return 190;
    case 'lamp':
      return 140;
    case 'plant-pot':
      return 85;
    default:
      return 350;
  }
}

/**
 * Extracts exact geometric & material quantities directly from the 3D ProjectSchema.
 */
export function computeProjectQuantityTakeoff(project: ProjectSchema): QuantityTakeoff {
  const sortedFloors = [...project.floors].sort((a, b) => a.levelIndex - b.levelIndex);
  const floorCount = Math.max(1, sortedFloors.length);

  let carpetAreaSqM = 0;
  let balconyAreaSqM = 0;
  const floorMatAreas = new Map<MaterialId, number>();

  for (const room of project.rooms) {
    const area = Math.max(0, room.bounds.width * room.bounds.depth);
    if (room.category === 'balcony' || room.category === 'terrace') {
      balconyAreaSqM += area;
    } else {
      carpetAreaSqM += area;
    }
    floorMatAreas.set(room.floorMaterial, (floorMatAreas.get(room.floorMaterial) ?? 0) + area);
  }

  const builtUpAreaSqM = Math.max(1, carpetAreaSqM + balconyAreaSqM * 0.5);
  const builtUpAreaSqFt = builtUpAreaSqM * SQM_TO_SQFT;
  const carpetAreaSqFt = carpetAreaSqM * SQM_TO_SQFT;

  // Slabs + Roof Slab
  let slabConcreteAreaSqM = 0;
  let slabConcreteVolCuM = 0;
  let groundFootprintSqM = 0;

  for (let i = 0; i < sortedFloors.length; i++) {
    const fl = sortedFloors[i];
    const slabGross = fl.slabs.reduce((s, r) => s + r.width * r.depth, 0);
    const cutoutArea = fl.cutouts.reduce((s, c) => s + c.width * c.depth, 0);
    const netArea = Math.max(0, slabGross - cutoutArea);
    slabConcreteAreaSqM += netArea;
    slabConcreteVolCuM += netArea * fl.slabThickness;
    if (i === 0) {
      groundFootprintSqM = Math.max(netArea, carpetAreaSqM / floorCount);
    }
  }

  // Top Roof Slab (0.22m slab matching houseBuilder.ts)
  const topFloor = sortedFloors[sortedFloors.length - 1];
  if (topFloor) {
    const topRooms = project.rooms.filter(
      (r) => r.floorId === topFloor.id && r.category !== 'balcony' && r.category !== 'terrace'
    );
    if (topRooms.length > 0) {
      const minX = Math.min(...topRooms.map((r) => r.bounds.x)) - 0.18;
      const maxX = Math.max(...topRooms.map((r) => r.bounds.x + r.bounds.width)) + 0.18;
      const minZ = Math.min(...topRooms.map((r) => r.bounds.z)) - 0.18;
      const topBalconies = project.rooms.filter(
        (r) => r.floorId === topFloor.id && r.category === 'balcony'
      );
      const maxZ =
        topBalconies.length > 0
          ? Math.max(...topBalconies.map((r) => r.bounds.z + r.bounds.depth)) + 0.12
          : Math.max(...topRooms.map((r) => r.bounds.z + r.bounds.depth)) + 0.25;
      const roofArea = Math.max(0, (maxX - minX) * (maxZ - minZ));
      const parapetPerimeter = 2 * ((maxX - minX) + (maxZ - minZ));
      slabConcreteAreaSqM += roofArea;
      slabConcreteVolCuM += roofArea * 0.22 + parapetPerimeter * 0.2 * 0.28;
    }
  }

  // Opening deductions keyed by wallId
  const openingAreaByWall = new Map<string, number>();
  let doorCount = 0;
  let archwayCount = 0;
  let windowCount = 0;
  let openingsGlazingSqM = 0;

  for (const op of project.openings) {
    const area = Math.max(0, op.width * op.height);
    openingAreaByWall.set(op.wallId, (openingAreaByWall.get(op.wallId) ?? 0) + area);
    if (op.kind === 'window') {
      windowCount += 1;
      openingsGlazingSqM += area;
    } else if (op.kind === 'door') {
      doorCount += 1;
      if (op.leafMaterial === 'glass-clear' || op.width >= 1.5) {
        openingsGlazingSqM += area * 0.75;
      }
    } else {
      archwayCount += 1;
    }
  }

  let exteriorWallGrossSqM = 0;
  let interiorWallGrossSqM = 0;
  let exteriorWallNetSqM = 0;
  let interiorWallNetSqM = 0;
  let masonryVolCuM = 0;
  let wallFactorWeightedSum = 0;
  let wallAreaForFactor = 0;

  for (const wall of project.walls) {
    const len = wallLength(wall);
    const gross = len * wall.height;
    const opDeduct = Math.min(gross * 0.85, openingAreaByWall.get(wall.id) ?? 0);
    const net = Math.max(0, gross - opDeduct);
    if (wall.isExterior) {
      exteriorWallGrossSqM += gross;
      exteriorWallNetSqM += net;
    } else {
      interiorWallGrossSqM += gross;
      interiorWallNetSqM += net;
    }
    masonryVolCuM += net * wall.thickness;
    wallFactorWeightedSum += net * wallMaterialFactor(wall.material);
    wallAreaForFactor += net;
  }

  const wallFinishCostFactor =
    wallAreaForFactor > 0 ? wallFactorWeightedSum / wallAreaForFactor : 1.0;

  // Plaster & Paint: both faces of interior walls + inner & outer faces of exterior walls + interior ceilings
  const plasterPaintSqM =
    interiorWallNetSqM * 2 + exteriorWallNetSqM * 2 + carpetAreaSqM;

  // Stairs & Balcony guardrails
  const stairCount = project.stairs.length;
  const stairStepsCount = project.stairs.reduce((s, st) => s + st.stepCount, 0);
  const stairRccVol = project.stairs.reduce(
    (s, st) => s + st.totalRun * st.width * 0.22,
    0
  );
  const balconyRailingLenM = project.rooms
    .filter((r) => r.category === 'balcony' || r.category === 'terrace')
    .reduce((s, b) => s + b.bounds.width + 2 * b.bounds.depth, 0);

  // Exterior plot items
  let exteriorPavingSqM = 0;
  let boundaryWallLenM = 0;
  for (const ext of project.exterior) {
    if (ext.kind === 'driveway' || ext.kind === 'walkway' || ext.kind === 'patio') {
      exteriorPavingSqM += ext.dimensions[0] * ext.dimensions[2];
    } else if (ext.kind === 'boundary-wall') {
      boundaryWallLenM += Math.max(ext.dimensions[0], ext.dimensions[2]);
    }
  }
  if (boundaryWallLenM === 0) {
    boundaryWallLenM = 2 * project.plot.length + project.plot.width;
  }

  const bathroomCount = project.rooms.filter((r) => r.category === 'bathroom').length;
  const kitchenCount = project.rooms.filter((r) => r.category === 'kitchen').length;

  // Civil Structural RCC Volume (Substructure footings/plinth + columns/beams + slabs + stairs)
  const foundationAndPlinthRcc = groundFootprintSqM * (0.145 + (floorCount - 1) * 0.045);
  const columnsAndBeamsRcc = builtUpAreaSqM * 0.095;
  const rccVolumeCuM =
    foundationAndPlinthRcc + columnsAndBeamsRcc + slabConcreteVolCuM + stairRccVol;

  // Civil material takeoffs (validated against IS/CPWD engineering consumption factors)
  const tmtSteelKg =
    foundationAndPlinthRcc * 115 +
    columnsAndBeamsRcc * 145 +
    (slabConcreteVolCuM + stairRccVol) * 92;
  const cementBags50Kg =
    rccVolumeCuM * 7.8 + masonryVolCuM * 1.4 + plasterPaintSqM * 0.14;
  const sandCuM =
    rccVolumeCuM * 0.44 + masonryVolCuM * 0.25 + plasterPaintSqM * 0.017;
  const aggregateCuM = rccVolumeCuM * 0.88;

  const floorFinishBreakdown = Array.from(floorMatAreas.entries()).map(
    ([materialId, areaSqM]) => ({
      materialId,
      areaSqM,
      costFactor: floorMaterialFactor(materialId),
    })
  );

  return {
    floorCount,
    carpetAreaSqM,
    carpetAreaSqFt,
    balconyAreaSqM,
    builtUpAreaSqM,
    builtUpAreaSqFt,
    groundFootprintSqM,
    slabConcreteAreaSqM,
    slabConcreteVolCuM,
    exteriorWallGrossSqM,
    interiorWallGrossSqM,
    openingsGlazingSqM,
    exteriorWallNetSqM,
    interiorWallNetSqM,
    masonryVolCuM,
    plasterPaintSqM,
    doorCount,
    archwayCount,
    windowCount,
    bathroomCount,
    kitchenCount,
    stairCount,
    stairStepsCount,
    balconyRailingLenM,
    exteriorPavingSqM,
    boundaryWallLenM,
    fixtureCount: project.fixtures.length,
    furnitureCount: project.furniture.length,
    rccVolumeCuM,
    tmtSteelKg,
    cementBags50Kg,
    sandCuM,
    aggregateCuM,
    floorFinishBreakdown,
    wallFinishCostFactor,
  };
}

/**
 * Produces an itemized, research-grounded construction estimate anchored to real
 * geometric quantities from the 3D design and regional benchmarks (CPWD / NAHB / BCIS / EU).
 */
export function calculateResearchCostEstimate(
  project: ProjectSchema,
  options: ResearchCostOptions
): ResearchCostEstimate {
  const cfg = COST_REGION_CONFIGS[options.region];
  const cityIndex =
    cfg.cityIndexes.find((c) => c.id === options.cityIndexId) ??
    cfg.cityIndexes[Math.min(1, cfg.cityIndexes.length - 1)];

  const takeoff = computeProjectQuantityTakeoff(project);
  const benchmarkRateSqFt = cfg.targetRatePerSqFt[options.tier] * cityIndex.multiplier;
  const targetRateSqFt =
    options.customRatePerSqFt && options.customRatePerSqFt > 0
      ? options.customRatePerSqFt
      : benchmarkRateSqFt;

  // USD equivalence factor for non-area itemized hardware / furniture pricing
  const usdEquivalentRate =
    targetRateSqFt / (COST_REGION_CONFIGS[options.region].targetRatePerSqFt.standard || 1);
  const currencyToUsdScale =
    options.region === 'IN'
      ? 84 * (targetRateSqFt / 2350)
      : usdEquivalentRate;

  const targetHardBaseline = takeoff.builtUpAreaSqFt * targetRateSqFt;

  // Weight each elemental stage against reference architectural ratios, then drive cost by REAL geometry deviations
  const tierFinishWeight =
    options.tier === 'economy'
      ? 0.9
      : options.tier === 'standard'
      ? 1.0
      : options.tier === 'premium'
      ? 1.12
      : 1.24;

  // Floor finish weighted area factor
  const totalRoomArea = takeoff.floorFinishBreakdown.reduce((s, f) => s + f.areaSqM, 0) || 1;
  const floorFinishFactor =
    takeoff.floorFinishBreakdown.reduce((s, f) => s + f.areaSqM * f.costFactor, 0) /
    totalRoomArea;

  // Stage 1: Site Work, Excavation & Foundation (~12.5% baseline, driven by ground footprint + storey count)
  const foundationDensityRatio =
    (takeoff.groundFootprintSqM * (1 + (takeoff.floorCount - 1) * 0.25)) /
    Math.max(1, takeoff.builtUpAreaSqM * 0.62);
  const stageFoundationCost =
    targetHardBaseline * 0.125 * Math.max(0.75, Math.min(1.4, foundationDensityRatio));

  // Stage 2: RCC Superstructure / Structural Framing (~27.5% baseline, driven by RCC volume + stairs)
  const expectedRcc = takeoff.builtUpAreaSqM * 0.34;
  const rccRatio = takeoff.rccVolumeCuM / Math.max(1, expectedRcc);
  const stageSuperstructureCost =
    targetHardBaseline * 0.275 * Math.max(0.8, Math.min(1.35, rccRatio));

  // Stage 3: Masonry & Partition Walling (~11% baseline, driven by net masonry m³)
  const expectedMasonry = takeoff.builtUpAreaSqM * 0.28;
  const masonryRatio = takeoff.masonryVolCuM / Math.max(1, expectedMasonry);
  const stageMasonryCost =
    targetHardBaseline * 0.11 * Math.max(0.75, Math.min(1.4, masonryRatio));

  // Stage 4: Doors, Windows & Architectural Glazing (~9.5% baseline + real opening counts/area)
  const openingIntensity =
    (takeoff.doorCount * 1.9 + takeoff.openingsGlazingSqM + takeoff.balconyRailingLenM * 0.65) /
    Math.max(1, takeoff.builtUpAreaSqM * 0.38);
  const stageOpeningsCost =
    targetHardBaseline *
    0.095 *
    Math.max(0.7, Math.min(1.45, openingIntensity)) *
    (options.tier === 'luxury' ? 1.15 : 1.0);

  // Stage 5: MEP — Electrical, Plumbing & Sanitary (~14.5% baseline + bath/kitchen/fixture intensity)
  const mepDriver =
    (takeoff.bathroomCount * 14 +
      takeoff.kitchenCount * 12 +
      takeoff.fixtureCount * 0.9 +
      takeoff.builtUpAreaSqM * 0.35) /
    Math.max(1, takeoff.builtUpAreaSqM * 0.72);
  const stageMepCost =
    targetHardBaseline *
    0.145 *
    Math.max(0.8, Math.min(1.4, mepDriver)) *
    (options.tier === 'premium' ? 1.06 : options.tier === 'luxury' ? 1.14 : 1.0);

  // Stage 6: Flooring, Plaster, Paint & Exterior Cladding (~19% baseline, responsive to actual floor & wall finish choices!)
  const materialFinishBlend = floorFinishFactor * 0.62 + takeoff.wallFinishCostFactor * 0.38;
  const stageFinishesCost =
    targetHardBaseline * 0.19 * materialFinishBlend * tierFinishWeight;

  // Stage 7: Site Exterior, Driveway Paving & Boundary (~6% baseline, driven by paving area & boundary wall)
  const siteIntensity =
    (takeoff.exteriorPavingSqM * 0.9 + takeoff.boundaryWallLenM * 1.1) /
    Math.max(1, takeoff.builtUpAreaSqM * 0.52);
  const stageSiteCost =
    targetHardBaseline * 0.06 * Math.max(0.7, Math.min(1.45, siteIntensity));

  const rawStages: Array<{
    id: string;
    stage: string;
    scopeSummary: string;
    quantityLabel: string;
    cost: number;
    category: CostStageItem['category'];
  }> = [
    {
      id: 'substructure',
      stage: '1. Excavation, Foundation & Plinth',
      scopeSummary:
        'Earthwork, PCC bed, isolated RCC footings, plinth beams & anti-termite treatment',
      quantityLabel: `${takeoff.groundFootprintSqM.toFixed(1)} m² footprint (${takeoff.floorCount}F)`,
      cost: stageFoundationCost,
      category: 'structural',
    },
    {
      id: 'superstructure',
      stage: '2. RCC Superstructure, Slabs & Stairs',
      scopeSummary: `Reinforced columns, beams, floor/roof slabs (~${(takeoff.tmtSteelKg / 1000).toFixed(2)} t steel, ~${Math.round(takeoff.cementBags50Kg)} cement bags total)`,
      quantityLabel: `${takeoff.rccVolumeCuM.toFixed(1)} m³ RCC • ${takeoff.stairStepsCount} stair steps`,
      cost: stageSuperstructureCost,
      category: 'structural',
    },
    {
      id: 'masonry',
      stage: '3. Masonry & Internal Partition Walling',
      scopeSummary:
        'Exterior perimeter & interior partition masonry/framing net of door & window openings',
      quantityLabel: `${takeoff.masonryVolCuM.toFixed(1)} m³ (${(takeoff.exteriorWallNetSqM + takeoff.interiorWallNetSqM).toFixed(0)} m² wall)`,
      cost: stageMasonryCost,
      category: 'structural',
    },
    {
      id: 'openings',
      stage: '4. Doors, Windows, Glazing & Railings',
      scopeSummary:
        'Entry & room doors, architectural windows, tempered glass sliding bays & balcony guardrails',
      quantityLabel: `${takeoff.doorCount} doors • ${takeoff.windowCount} windows (${takeoff.openingsGlazingSqM.toFixed(1)} m² glass)`,
      cost: stageOpeningsCost,
      category: 'finishing',
    },
    {
      id: 'mep',
      stage: '5. MEP Systems (Electrical, Plumbing & Sanitary)',
      scopeSummary:
        'Concealed wiring, distribution boards, CPVC/UPVC piping, bathroom sanitaryware & fixtures',
      quantityLabel: `${takeoff.bathroomCount} bath(s) • ${takeoff.kitchenCount} kitchen • ${takeoff.fixtureCount} fixtures`,
      cost: stageMepCost,
      category: 'mep',
    },
    {
      id: 'finishes',
      stage: '6. Flooring, Plaster, Paint & Facade Cladding',
      scopeSummary:
        'Room flooring (reflects live material choices), internal/external plaster, putty, paint & waterproofing',
      quantityLabel: `${(takeoff.carpetAreaSqM + takeoff.balconyAreaSqM).toFixed(1)} m² floor • ${takeoff.plasterPaintSqM.toFixed(0)} m² paint`,
      cost: stageFinishesCost,
      category: 'finishing',
    },
    {
      id: 'site',
      stage: '7. Site Development, Paving & Boundary',
      scopeSummary:
        'Compound/perimeter wall, entry gate, courtyard/driveway paving & external landscape dressing',
      quantityLabel: `${takeoff.exteriorPavingSqM.toFixed(1)} m² paving • ${takeoff.boundaryWallLenM.toFixed(0)} m perimeter`,
      cost: stageSiteCost,
      category: 'site',
    },
  ];

  const hardConstructionCost = Math.round(
    rawStages.reduce((sum, s) => sum + s.cost, 0)
  );

  const stages: CostStageItem[] = rawStages.map((s) => {
    const rounded = Math.round(s.cost);
    const sharePercent =
      hardConstructionCost > 0
        ? Number(((rounded / hardConstructionCost) * 100).toFixed(1))
        : 0;
    const perSqFt = rounded / takeoff.builtUpAreaSqFt;
    return {
      id: s.id,
      stage: s.stage,
      scopeSummary: s.scopeSummary,
      quantityLabel: s.quantityLabel,
      unitRateLabel: `${cfg.currencySymbol}${Math.round(perSqFt).toLocaleString()}/sq ft`,
      cost: rounded,
      sharePercent,
      category: s.category,
    };
  });

  // Stage 8: Loose Furniture & Appliances Allowance derived from placed 3D furniture
  const tierFurnMult =
    options.tier === 'economy'
      ? 0.72
      : options.tier === 'standard'
      ? 1.0
      : options.tier === 'premium'
      ? 1.38
      : 1.9;
  const rawFurnitureUSD = project.furniture.reduce(
    (sum, item) => sum + furnitureUnitPriceUSD(item.kind),
    0
  );
  // Adjust local market multiplier for furniture (India domestic joinery ~0.55x US retail USD parity)
  const regionFurnParity = options.region === 'IN' ? 0.52 : 1.0;
  const calculatedFurnitureCost = Math.round(
    rawFurnitureUSD * currencyToUsdScale * regionFurnParity * tierFurnMult
  );
  const includeInteriorFurniture = options.includeInteriorFurniture ?? true;
  const interiorFurnishingCost = includeInteriorFurniture ? calculatedFurnitureCost : 0;

  const includeDesignPermits = options.includeDesignPermits ?? true;
  const designPermitsCost = includeDesignPermits
    ? Math.round(hardConstructionCost * 0.055)
    : 0;

  const contingencyPercent = options.contingencyPercent ?? 5;
  const contingencyCost = Math.round(
    (hardConstructionCost + interiorFurnishingCost) * (contingencyPercent / 100)
  );

  const grandTotalCost =
    hardConstructionCost +
    interiorFurnishingCost +
    designPermitsCost +
    contingencyCost;

  const costPerSqFtHard = Math.round(hardConstructionCost / takeoff.builtUpAreaSqFt);
  const costPerSqMHard = Math.round(hardConstructionCost / takeoff.builtUpAreaSqM);
  const costPerSqFtAllIn = Math.round(grandTotalCost / takeoff.builtUpAreaSqFt);

  const materialsCost = Math.round(hardConstructionCost * cfg.resourceSplit.materials);
  const labourCost = Math.round(hardConstructionCost * cfg.resourceSplit.labour);
  const overheadsCost = hardConstructionCost - materialsCost - labourCost;

  return {
    region: options.region,
    regionName: cfg.name,
    cityIndexLabel: cityIndex.label,
    tier: options.tier,
    currencySymbol: cfg.currencySymbol,
    currencyCode: cfg.currencyCode,
    rateDate: new Date().toISOString().slice(0, 10),
    takeoff,
    stages,
    hardConstructionCost,
    costPerSqFtHard,
    costPerSqMHard,
    interiorFurnishingCost,
    designPermitsCost,
    contingencyCost,
    contingencyPercent,
    includeDesignPermits,
    includeInteriorFurniture,
    grandTotalCost,
    costPerSqFtAllIn,
    resourceBreakdown: {
      materialsCost,
      labourCost,
      overheadsCost,
      materialsPercent: Math.round(cfg.resourceSplit.materials * 100),
      labourPercent: Math.round(cfg.resourceSplit.labour * 100),
      overheadsPercent: Math.round(cfg.resourceSplit.overheads * 100),
    },
    materialQuantities: {
      cementBags50Kg: Math.round(takeoff.cementBags50Kg),
      tmtSteelTonnes: Number((takeoff.tmtSteelKg / 1000).toFixed(2)),
      sandCuM: Number(takeoff.sandCuM.toFixed(1)),
      aggregateCuM: Number(takeoff.aggregateCuM.toFixed(1)),
      masonryVolCuM: Number(takeoff.masonryVolCuM.toFixed(1)),
      flooringAreaSqM: Number((takeoff.carpetAreaSqM + takeoff.balconyAreaSqM).toFixed(1)),
      paintPlasterAreaSqM: Math.round(takeoff.plasterPaintSqM),
    },
    sourceCitation: {
      sourceName: cfg.sourceName,
      sourceSummary: cfg.sourceSummary,
      benchmarkRatePerSqFt: Math.round(benchmarkRateSqFt),
      effectiveRatePerSqM: costPerSqMHard,
    },
    notes: [
      `Built-up area: ${takeoff.builtUpAreaSqM.toFixed(1)} m² (${Math.round(takeoff.builtUpAreaSqFt).toLocaleString()} sq ft) across ${takeoff.floorCount} storey(s), weighting balconies/terraces at 50% per IS 3861 / CPWD Plinth Area norms.`,
      `Net wall masonry volume (${takeoff.masonryVolCuM.toFixed(1)} m³) deducts ${takeoff.doorCount + takeoff.windowCount + takeoff.archwayCount} openings (${takeoff.openingsGlazingSqM.toFixed(1)} m² glazing) directly from the 3D wall geometry.`,
      `Room finishes reflect active material selections across ${takeoff.floorFinishBreakdown.length} finish type(s); changing room floors or walls in Room Inspector updates finishing cost live.`,
      `Excludes land/plot acquisition, municipal sewer/grid connection fees, and deep piling if soil bearing capacity requires special foundation design.`,
    ],
  };
}

/**
 * Generates an itemized Bill of Quantities (BOQ) CSV report for external spreadsheet import.
 */
export function buildCostBoqCsv(project: ProjectSchema, estimate: ResearchCostEstimate): string {
  const rows: string[][] = [
    ['ArchiVision 3D - Quantity Takeoff & Research Cost Estimate'],
    ['Project', project.name],
    ['Benchmark Standard', estimate.sourceCitation.sourceName],
    ['Location Tier', estimate.cityIndexLabel],
    ['Specification Tier', estimate.tier.toUpperCase()],
    ['Built-Up Area (sq m)', estimate.takeoff.builtUpAreaSqM.toFixed(1)],
    ['Built-Up Area (sq ft)', Math.round(estimate.takeoff.builtUpAreaSqFt).toString()],
    ['Currency', estimate.currencyCode],
    [],
    ['Stage', 'Scope', 'Measured Quantity', 'Effective Unit Rate', `Cost (${estimate.currencyCode})`, 'Share (%)'],
  ];

  for (const st of estimate.stages) {
    rows.push([
      st.stage,
      st.scopeSummary,
      st.quantityLabel,
      st.unitRateLabel,
      st.cost.toString(),
      `${st.sharePercent}%`,
    ]);
  }

  rows.push([]);
  rows.push(['Hard Construction Subtotal', '', `${Math.round(estimate.takeoff.builtUpAreaSqFt)} sq ft`, `${estimate.currencySymbol}${estimate.costPerSqFtHard}/sq ft`, estimate.hardConstructionCost.toString(), '100%']);
  if (estimate.includeInteriorFurniture) {
    rows.push(['Loose Furniture & Appliances Allowance', `${estimate.takeoff.furnitureCount} placed items`, `${estimate.takeoff.furnitureCount} pcs`, '', estimate.interiorFurnishingCost.toString(), '']);
  }
  if (estimate.includeDesignPermits) {
    rows.push(['Architecture, Structural Engineering & Sanctions (5.5%)', 'Soil test, drawings, permits', '5.5% of hard cost', '', estimate.designPermitsCost.toString(), '']);
  }
  rows.push([`Price Contingency Reserve (${estimate.contingencyPercent}%)`, 'Material & escalation buffer', `${estimate.contingencyPercent}%`, '', estimate.contingencyCost.toString(), '']);
  rows.push(['GRAND TOTAL INDICATIVE BUDGET', '', `${Math.round(estimate.takeoff.builtUpAreaSqFt)} sq ft`, `${estimate.currencySymbol}${estimate.costPerSqFtAllIn}/sq ft all-in`, estimate.grandTotalCost.toString(), '']);
  rows.push([]);
  rows.push(['Core Civil Material Takeoff', 'Quantity', 'Unit']);
  rows.push(['Cement (OPC/PPC 50kg bags)', estimate.materialQuantities.cementBags50Kg.toString(), 'bags']);
  rows.push(['TMT Reinforcement Steel (Fe-500D)', estimate.materialQuantities.tmtSteelTonnes.toString(), 'tonnes']);
  rows.push(['M-Sand / River Sand', estimate.materialQuantities.sandCuM.toString(), 'cu m']);
  rows.push(['Coarse Aggregate (20mm/10mm)', estimate.materialQuantities.aggregateCuM.toString(), 'cu m']);
  rows.push(['Masonry Wall Volume', estimate.materialQuantities.masonryVolCuM.toString(), 'cu m']);
  rows.push(['Flooring Area', estimate.materialQuantities.flooringAreaSqM.toString(), 'sq m']);
  rows.push(['Plaster & Paint Surface', estimate.materialQuantities.paintPlasterAreaSqM.toString(), 'sq m']);

  return rows
    .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');
}

// ============================================================================
// Backward-compatible wrapper preserved for existing callers & unit tests
// ============================================================================

export interface CostEstimateInput {
  tier: 'standard' | 'premium' | 'luxury';
  /** Base structural + shell rate per m² of built-up area (configurable local rate). */
  baseRatePerSqM: number;
  currencySymbol: string;
}

export interface CostEstimateBreakdown {
  builtUpAreaSqM: number;
  floorCount: number;
  structuralCost: number;
  finishingCost: number;
  electricalPlumbingCost: number;
  interiorAllowancesCost: number;
  totalEstimatedCost: number;
  rateDate: string;
  assumptions: string[];
}

export function calculatePreliminaryCostEstimate(
  project: ProjectSchema,
  input: CostEstimateInput
): CostEstimateBreakdown {
  const region: CostRegionCode =
    input.currencySymbol === '₹'
      ? 'IN'
      : input.currencySymbol === '£'
      ? 'UK'
      : input.currencySymbol === '€'
      ? 'EU'
      : 'US';
  const customRatePerSqFt = (input.baseRatePerSqM * 1.48) / SQM_TO_SQFT;
  const full = calculateResearchCostEstimate(project, {
    region,
    tier: input.tier,
    customRatePerSqFt,
    contingencyPercent: 0,
    includeDesignPermits: false,
    includeInteriorFurniture: true,
  });

  const structuralCost = full.stages
    .filter((s) => s.category === 'structural' || s.category === 'site')
    .reduce((sum, s) => sum + s.cost, 0);
  const finishingCost = full.stages
    .filter((s) => s.category === 'finishing')
    .reduce((sum, s) => sum + s.cost, 0);
  const electricalPlumbingCost = full.stages
    .filter((s) => s.category === 'mep')
    .reduce((sum, s) => sum + s.cost, 0);
  const interiorAllowancesCost = full.interiorFurnishingCost;

  return {
    builtUpAreaSqM: Number(full.takeoff.builtUpAreaSqM.toFixed(1)),
    floorCount: full.takeoff.floorCount,
    structuralCost,
    finishingCost,
    electricalPlumbingCost,
    interiorAllowancesCost,
    totalEstimatedCost:
      structuralCost + finishingCost + electricalPlumbingCost + interiorAllowancesCost,
    rateDate: full.rateDate,
    assumptions: full.notes,
  };
}
