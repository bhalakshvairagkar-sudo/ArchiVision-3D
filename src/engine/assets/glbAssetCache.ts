import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { getPooledStandardMaterial } from '@/engine/materials/textures';
import type { FurnitureItem, MaterialId } from '@/engine/schema/types';

export interface CachedGlbTemplate {
  url: string;
  scene: THREE.Group;
  partCount: number;
  boundsSize: THREE.Vector3;
  boundsMinY: number;
}

export interface GlbCacheStats {
  loadedCount: number;
  inFlightCount: number;
  failedCount: number;
  hits: number;
  misses: number;
}

export const PRIORITY_GLB_ASSET_MAP: Partial<Record<FurnitureItem['kind'], string>> = {
  sofa: '/assets/models/sofa-modern.glb',
  bed: '/assets/models/bed-queen.glb',
  'kitchen-counter': '/assets/models/kitchen-counter.glb',
  'kitchen-island': '/assets/models/kitchen-island.glb',
  vanity: '/assets/models/bathroom-vanity.glb',
  toilet: '/assets/models/bathroom-toilet.glb',
  shower: '/assets/models/bathroom-shower.glb',
};

export const DOOR_GLB_URL = '/assets/models/door-architectural.glb';

const templateCache = new Map<string, CachedGlbTemplate>();
const inFlightLoads = new Map<string, Promise<CachedGlbTemplate | null>>();
const failedUrls = new Set<string>();
const stats: GlbCacheStats = {
  loadedCount: 0,
  inFlightCount: 0,
  failedCount: 0,
  hits: 0,
  misses: 0,
};

let sharedLoader: GLTFLoader | null = null;
function getLoader(): GLTFLoader {
  if (!sharedLoader) {
    sharedLoader = new GLTFLoader();
  }
  return sharedLoader;
}

function finalizeParsedGroup(url: string, group: THREE.Group): CachedGlbTemplate {
  let partCount = 0;
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      partCount += 1;
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
  const box = new THREE.Box3().setFromObject(group);
  const boundsSize = new THREE.Vector3();
  box.getSize(boundsSize);
  const template: CachedGlbTemplate = {
    url,
    scene: group,
    partCount,
    boundsSize,
    boundsMinY: Number.isFinite(box.min.y) ? box.min.y : 0,
  };
  templateCache.set(url, template);
  stats.loadedCount = templateCache.size;
  return template;
}

/**
 * Parses and caches an in-memory ArrayBuffer GLB payload (used by tests or custom buffers).
 */
export async function parseGlbBufferIntoCache(
  cacheKey: string,
  buffer: ArrayBuffer
): Promise<CachedGlbTemplate> {
  const existing = templateCache.get(cacheKey);
  if (existing) {
    stats.hits += 1;
    return existing;
  }
  stats.misses += 1;
  const loader = getLoader();
  return new Promise<CachedGlbTemplate>((resolve, reject) => {
    loader.parse(
      buffer,
      '',
      (gltf) => resolve(finalizeParsedGroup(cacheKey, gltf.scene)),
      (err) => reject(err)
    );
  });
}

/**
 * Fetches, parses, and caches a GLB asset with in-flight request deduplication.
 * Returns null gracefully on non-browser environments or fetch failure so callers
 * seamlessly keep procedural geometry without blocking rendering.
 */
export async function loadGlbTemplate(url: string): Promise<CachedGlbTemplate | null> {
  const cached = templateCache.get(url);
  if (cached) {
    stats.hits += 1;
    return cached;
  }
  if (failedUrls.has(url)) {
    return null;
  }
  const existingInFlight = inFlightLoads.get(url);
  if (existingInFlight) {
    stats.hits += 1;
    return existingInFlight;
  }

  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return null;
  }

  stats.misses += 1;
  const loader = getLoader();
  const promise = new Promise<CachedGlbTemplate | null>((resolve) => {
    loader.load(
      url,
      (gltf) => {
        inFlightLoads.delete(url);
        stats.inFlightCount = inFlightLoads.size;
        resolve(finalizeParsedGroup(url, gltf.scene));
      },
      undefined,
      () => {
        inFlightLoads.delete(url);
        failedUrls.add(url);
        stats.inFlightCount = inFlightLoads.size;
        stats.failedCount = failedUrls.size;
        resolve(null);
      }
    );
  });

  inFlightLoads.set(url, promise);
  stats.inFlightCount = inFlightLoads.size;
  return promise;
}

export function getGlbUrlForFurniture(kind: FurnitureItem['kind']): string | null {
  return PRIORITY_GLB_ASSET_MAP[kind] ?? null;
}

export function preloadPriorityGlbAssets(): void {
  if (typeof window === 'undefined') return;
  const urls = new Set<string>([
    DOOR_GLB_URL,
    ...Object.values(PRIORITY_GLB_ASSET_MAP).filter((u): u is string => Boolean(u)),
  ]);
  for (const url of urls) {
    void loadGlbTemplate(url);
  }
}

export function useCachedGlbTemplate(url: string | null): CachedGlbTemplate | null {
  const [template, setTemplate] = useState<CachedGlbTemplate | null>(() =>
    url ? templateCache.get(url) ?? null : null
  );

  useEffect(() => {
    if (!url) {
      setTemplate(null);
      return;
    }
    const immediate = templateCache.get(url);
    if (immediate) {
      setTemplate(immediate);
      return;
    }
    let mounted = true;
    void loadGlbTemplate(url).then((loaded) => {
      if (mounted && loaded) {
        setTemplate(loaded);
      }
    });
    return () => {
      mounted = false;
    };
  }, [url]);

  return template;
}

/**
 * Clones a cached GLB template while sharing immutable BufferGeometry instances and
 * mapping node roles (`primary__`, `secondary__`, `hardware__`, `glass__`, `linen__`)
 * onto GPU-pooled MeshStandardMaterials so visual quality scales without duplicate GPU memory.
 */
export function instantiateStyledGlbGroup(
  template: CachedGlbTemplate,
  options: {
    primaryMaterial: MaterialId;
    secondaryMaterial?: MaterialId;
    emissive?: string;
    emissiveIntensity?: number;
    castShadow?: boolean;
    receiveShadow?: boolean;
  }
): THREE.Group {
  const clone = template.scene.clone(true);
  const secondary = options.secondaryMaterial ?? options.primaryMaterial;
  const emissive = options.emissive ?? '#000000';
  const emissiveIntensity = options.emissiveIntensity ?? 0;

  clone.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    node.castShadow = options.castShadow ?? true;
    node.receiveShadow = options.receiveShadow ?? true;

    const tag = (node.name || '').toLowerCase();
    if (tag.startsWith('primary__')) {
      node.material = getPooledStandardMaterial(options.primaryMaterial, {
        emissive,
        emissiveIntensity,
      });
    } else if (tag.startsWith('secondary__')) {
      node.material = getPooledStandardMaterial(secondary, {
        emissive,
        emissiveIntensity: emissiveIntensity * 0.5,
      });
    } else if (tag.startsWith('glass__')) {
      node.material = getPooledStandardMaterial('glass-clear');
    } else if (tag.startsWith('hardware__')) {
      node.material = getPooledStandardMaterial('metal-brass', {
        colorOverride: '#d8e0e8',
        roughnessOverride: 0.2,
        metalnessOverride: 0.9,
      });
    } else if (tag.startsWith('linen__')) {
      node.material = getPooledStandardMaterial('concrete-white-frame', {
        colorOverride: '#f5f2eb',
        roughnessOverride: 0.22,
        metalnessOverride: 0.02,
        emissive,
        emissiveIntensity: emissiveIntensity * 0.35,
      });
    } else if (tag.startsWith('accent__')) {
      node.material = getPooledStandardMaterial('plaster-sage', {
        emissive,
        emissiveIntensity: emissiveIntensity * 0.35,
      });
    }
  });

  return clone;
}

export function getGlbCacheStats(): GlbCacheStats {
  return {
    ...stats,
    loadedCount: templateCache.size,
    inFlightCount: inFlightLoads.size,
    failedCount: failedUrls.size,
  };
}

export function clearGlbCache(): void {
  for (const tmpl of templateCache.values()) {
    tmpl.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose();
      }
    });
  }
  templateCache.clear();
  inFlightLoads.clear();
  failedUrls.clear();
  stats.loadedCount = 0;
  stats.inFlightCount = 0;
  stats.failedCount = 0;
  stats.hits = 0;
  stats.misses = 0;
}
