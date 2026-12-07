import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { buildHouseGeometry } from '@/engine/geometry/houseBuilder';
import { MATERIAL_CATALOG } from '@/engine/materials/catalog';
import type { ProjectSchema } from '@/engine/schema/types';

export interface GlbExportStats {
  meshCount: number;
  triangleCount: number;
  byteLength: number;
  validHeader: boolean;
}

/**
 * Builds a clean standalone Three.js scene group from the house schema and
 * procedural geometry so GLTFExporter produces verified meshes & PBR materials.
 */
export function buildExportSceneGroup(project: ProjectSchema): {
  group: THREE.Group;
  meshCount: number;
  triangleCount: number;
} {
  const geometryData = buildHouseGeometry(project);
  const group = new THREE.Group();
  group.name = project.name.replace(/\s+/g, '_') || 'ArchiVisionHouse';

  const materialCache = new Map<string, THREE.MeshStandardMaterial>();
  const getMat = (matId: keyof typeof MATERIAL_CATALOG) => {
    const existing = materialCache.get(matId);
    if (existing) return existing;
    const spec = MATERIAL_CATALOG[matId] ?? MATERIAL_CATALOG['concrete-smooth'];
    const mat = new THREE.MeshStandardMaterial({
      name: spec.name,
      color: new THREE.Color(spec.color),
      roughness: spec.roughness,
      metalness: spec.metalness,
      transparent: Boolean(spec.transparent),
      opacity: spec.opacity ?? 1.0,
    });
    materialCache.set(matId, mat);
    return mat;
  };

  let meshCount = 0;
  let triangleCount = 0;

  for (const box of geometryData.boxes) {
    const geom = new THREE.BoxGeometry(box.size[0], box.size[1], box.size[2]);
    const mesh = new THREE.Mesh(geom, getMat(box.material));
    mesh.name = box.id;
    mesh.position.set(box.center[0], box.center[1], box.center[2]);
    mesh.rotation.set(0, box.rotationY, 0);
    group.add(mesh);
    meshCount += 1;
    triangleCount += 12; // 12 triangles per BoxGeometry
  }

  const floorMap = new Map(project.floors.map((f) => [f.id, f]));
  for (const item of project.furniture) {
    const floorElev = floorMap.get(item.floorId)?.elevation ?? 0;
    const [w, h, d] = item.dimensions;
    const geom = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geom, getMat(item.primaryMaterial));
    mesh.name = `${item.id}_${item.name.replace(/\s+/g, '_')}`;
    mesh.position.set(
      item.position[0],
      floorElev + item.position[1] + h * 0.5,
      item.position[2]
    );
    mesh.rotation.set(0, item.rotationY, 0);
    group.add(mesh);
    meshCount += 1;
    triangleCount += 12;
  }

  return { group, meshCount, triangleCount };
}

export async function exportProjectToGlb(project: ProjectSchema): Promise<{
  blob: Blob;
  stats: GlbExportStats;
}> {
  const { group, meshCount, triangleCount } = buildExportSceneGroup(project);
  const exporter = new GLTFExporter();
  const result = await exporter.parseAsync(group, { binary: true });

  if (!(result instanceof ArrayBuffer)) {
    throw new Error('GLTFExporter did not return a binary ArrayBuffer.');
  }

  // Verify glTF binary magic header "glTF" (0x46546C67 little-endian)
  const view = new DataView(result);
  const magic = view.byteLength >= 12 ? view.getUint32(0, true) : 0;
  const validHeader = magic === 0x46546c67;

  // Clean up allocated geometries/materials
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material.dispose();
      }
    }
  });

  if (!validHeader) {
    throw new Error('Generated GLB failed binary header verification.');
  }

  return {
    blob: new Blob([result], { type: 'model/gltf-binary' }),
    stats: {
      meshCount,
      triangleCount,
      byteLength: result.byteLength,
      validHeader,
    },
  };
}
