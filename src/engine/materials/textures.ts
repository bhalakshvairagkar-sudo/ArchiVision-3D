import * as THREE from 'three';
import { MATERIAL_CATALOG, type TexturePattern } from '@/engine/materials/catalog';
import type { MaterialId } from '@/engine/schema/types';

export interface MaterialMapBundle {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

const mapCache = new Map<TexturePattern, MaterialMapBundle>();
const materialPool = new Map<string, THREE.MeshStandardMaterial>();

function makeSeededRandom(seedInit: number) {
  let seed = seedInit;
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

function buildPatternBundle(pattern: TexturePattern): MaterialMapBundle {
  const size = 256;
  const albedoCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  albedoCanvas.width = bumpCanvas.width = roughCanvas.width = size;
  albedoCanvas.height = bumpCanvas.height = roughCanvas.height = size;

  const aCtx = albedoCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;

  aCtx.fillStyle = '#f2f2f2';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d0d0d0';
  rCtx.fillRect(0, 0, size, size);

  const rand = makeSeededRandom(101);

  if (pattern === 'wood') {
    for (let y = 0; y < size; y += 2) {
      const wave = Math.sin(y * 0.16) * 12 + Math.cos(y * 0.05) * 9 + (rand() - 0.5) * 8;
      const a = Math.max(198, Math.min(252, Math.round(234 + wave)));
      const b = Math.max(85, Math.min(185, Math.round(135 + wave * 1.4)));
      const r = Math.max(165, Math.min(245, Math.round(212 - wave * 0.9)));
      aCtx.fillStyle = `rgb(${a},${a - 4},${a - 8})`;
      aCtx.fillRect(0, y, size, 2);
      bCtx.fillStyle = `rgb(${b},${b},${b})`;
      bCtx.fillRect(0, y, size, 2);
      rCtx.fillStyle = `rgb(${r},${r},${r})`;
      rCtx.fillRect(0, y, size, 2);
    }
    // Crisp plank grooves
    aCtx.strokeStyle = 'rgba(0,0,0,0.22)';
    bCtx.strokeStyle = '#303030';
    rCtx.strokeStyle = '#f5f5f5';
    aCtx.lineWidth = bCtx.lineWidth = rCtx.lineWidth = 2;
    for (let y = 0; y < size; y += 42) {
      for (const ctx of [aCtx, bCtx, rCtx]) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(size, y);
        ctx.stroke();
      }
    }
  } else if (pattern === 'slats') {
    // Deep horizontal architectural wood louver slats
    const slatPitch = 16;
    for (let y = 0; y < size; y++) {
      const local = y % slatPitch;
      const isGap = local < 4;
      const a = isGap ? 95 : Math.round(220 + Math.sin(local * 0.4) * 20 + (rand() - 0.5) * 10);
      const b = isGap ? 20 : Math.round(165 + Math.sin((local / slatPitch) * Math.PI) * 70);
      const r = isGap ? 245 : 175;
      aCtx.fillStyle = `rgb(${a},${a},${a})`;
      aCtx.fillRect(0, y, size, 1);
      bCtx.fillStyle = `rgb(${b},${b},${b})`;
      bCtx.fillRect(0, y, size, 1);
      rCtx.fillStyle = `rgb(${r},${r},${r})`;
      rCtx.fillRect(0, y, size, 1);
    }
  } else if (pattern === 'tile' || pattern === 'paver') {
    const step = pattern === 'paver' ? 128 : 64;
    aCtx.fillStyle = '#f6f6f6';
    aCtx.fillRect(0, 0, size, size);
    // Subtle stone grain
    for (let i = 0; i < 600; i++) {
      const v = Math.round(226 + rand() * 24);
      const x = rand() * size;
      const y = rand() * size;
      aCtx.fillStyle = `rgba(${v},${v},${v},0.35)`;
      aCtx.fillRect(x, y, 3, 3);
      bCtx.fillStyle = `rgba(${120 + Math.round(rand() * 30)},${120 + Math.round(rand() * 30)},${120 + Math.round(rand() * 30)},0.4)`;
      bCtx.fillRect(x, y, 3, 3);
    }
    aCtx.strokeStyle = 'rgba(0,0,0,0.16)';
    bCtx.strokeStyle = '#383838';
    rCtx.strokeStyle = '#ececec';
    aCtx.lineWidth = bCtx.lineWidth = rCtx.lineWidth = pattern === 'paver' ? 3 : 2;
    for (let i = 0; i <= size; i += step) {
      for (const ctx of [aCtx, bCtx, rCtx]) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, size);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(size, i);
        ctx.stroke();
      }
    }
  } else if (pattern === 'terrazzo') {
    const specks = ['#9ca3af', '#78716c', '#d6d3d1', '#b45309', '#475569'];
    for (let i = 0; i < 180; i++) {
      aCtx.fillStyle = specks[i % specks.length];
      aCtx.globalAlpha = 0.25;
      aCtx.beginPath();
      aCtx.arc(rand() * size, rand() * size, 1.5 + rand() * 3.5, 0, Math.PI * 2);
      aCtx.fill();
    }
    aCtx.globalAlpha = 1;
  } else if (pattern === 'fabric') {
    aCtx.strokeStyle = 'rgba(0,0,0,0.08)';
    bCtx.strokeStyle = 'rgba(190,190,190,0.45)';
    for (let i = 0; i < size; i += 4) {
      aCtx.beginPath();
      aCtx.moveTo(i, 0);
      aCtx.lineTo(i, size);
      aCtx.stroke();
      aCtx.beginPath();
      aCtx.moveTo(0, i);
      aCtx.lineTo(size, i);
      aCtx.stroke();
      bCtx.beginPath();
      bCtx.moveTo(i, 0);
      bCtx.lineTo(i, size);
      bCtx.stroke();
    }
  } else if (pattern === 'foliage') {
    for (let i = 0; i < 1800; i++) {
      const shade = Math.round(160 + rand() * 90);
      const x = rand() * size;
      const y = rand() * size;
      const w = 2 + rand() * 4;
      aCtx.fillStyle = `rgb(${shade - 10},${shade + 5},${shade - 12})`;
      aCtx.fillRect(x, y, w, w);
      const bv = Math.round(70 + rand() * 170);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x, y, w, w);
    }
  } else {
    // Plaster / concrete micro-grain
    for (let i = 0; i < 900; i++) {
      const shade = Math.round(228 + rand() * 26);
      const x = rand() * size;
      const y = rand() * size;
      aCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
      aCtx.fillRect(x, y, 4, 4);
      const bv = Math.round(115 + rand() * 30);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x, y, 4, 4);
    }
  }

  const configureTex = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = 4;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    map: configureTex(albedoCanvas, true),
    bumpMap: configureTex(bumpCanvas, false),
    roughnessMap: configureTex(roughCanvas, false),
  };
}

export function getMaterialMaps(
  pattern?: TexturePattern
): MaterialMapBundle | null {
  if (!pattern || pattern === 'none' || typeof document === 'undefined') {
    return null;
  }
  const existing = mapCache.get(pattern);
  if (existing) return existing;

  const bundle = buildPatternBundle(pattern);
  mapCache.set(pattern, bundle);
  return bundle;
}

export function getProceduralTexture(
  pattern?: TexturePattern
): THREE.CanvasTexture | null {
  return getMaterialMaps(pattern)?.map ?? null;
}

export interface PooledMaterialOptions {
  emissive?: string;
  emissiveIntensity?: number;
  roughnessOverride?: number;
  metalnessOverride?: number;
  colorOverride?: string;
}

/**
 * Returns a shared, GPU-pooled MeshStandardMaterial bound to cached CanvasTextures
 * so repeated architectural & GLB surfaces reuse compiled shader programs.
 */
export function getPooledStandardMaterial(
  matId: MaterialId,
  options: PooledMaterialOptions = {}
): THREE.MeshStandardMaterial {
  const spec = MATERIAL_CATALOG[matId] ?? MATERIAL_CATALOG['concrete-smooth'];
  const emissive = options.emissive ?? '#000000';
  const emissiveIntensity = options.emissiveIntensity ?? 0;
  const color = options.colorOverride ?? spec.color;
  const roughness = options.roughnessOverride ?? spec.roughness;
  const metalness = options.metalnessOverride ?? spec.metalness;

  const key = `${matId}|${color}|${roughness.toFixed(2)}|${metalness.toFixed(2)}|${emissive}|${emissiveIntensity.toFixed(2)}|${spec.transparent ? 1 : 0}`;
  const existing = materialPool.get(key);
  if (existing) return existing;

  const maps = getMaterialMaps(spec.pattern);
  const mat = new THREE.MeshStandardMaterial({
    color,
    map: maps?.map ?? null,
    bumpMap: maps?.bumpMap ?? null,
    bumpScale: spec.bumpScale ?? 0.008,
    roughnessMap: maps?.roughnessMap ?? null,
    roughness,
    metalness,
    emissive,
    emissiveIntensity,
    transparent: Boolean(spec.transparent),
    opacity: spec.opacity ?? 1,
    depthWrite: !spec.transparent,
  });
  materialPool.set(key, mat);
  return mat;
}

export function getMaterialTextureCacheStats(): {
  cachedPatternBundles: number;
  pooledMaterials: number;
} {
  return {
    cachedPatternBundles: mapCache.size,
    pooledMaterials: materialPool.size,
  };
}

export function disposeMaterialAndTextureCache(): void {
  for (const bundle of mapCache.values()) {
    bundle.map.dispose();
    bundle.bumpMap.dispose();
    bundle.roughnessMap.dispose();
  }
  mapCache.clear();
  for (const mat of materialPool.values()) {
    mat.dispose();
  }
  materialPool.clear();
}
