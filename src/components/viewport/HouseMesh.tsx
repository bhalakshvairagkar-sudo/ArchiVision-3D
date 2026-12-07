import type { ThreeEvent } from '@react-three/fiber';
import { useMemo } from 'react';
import type { BoxMeshSpec, GeneratedHouseGeometry } from '@/engine/geometry/types';
import { MATERIAL_CATALOG } from '@/engine/materials/catalog';
import { getMaterialMaps } from '@/engine/materials/textures';
import type { ExteriorElement, FloorConfig, SelectableEntity, ViewMode } from '@/engine/schema/types';

interface HouseMeshProps {
  geometry: GeneratedHouseGeometry;
  floors: FloorConfig[];
  exterior: ExteriorElement[];
  plotWidth: number;
  plotLength: number;
  viewMode: ViewMode;
  activeFloorId: string | 'all';
  selected: SelectableEntity | null;
  showColliders: boolean;
  onSelect: (entity: SelectableEntity) => void;
}

export function HouseMesh({
  geometry,
  floors,
  exterior,
  plotWidth,
  plotLength,
  viewMode,
  activeFloorId,
  selected,
  showColliders,
  onSelect,
}: HouseMeshProps) {
  const activeLevelIndex = useMemo(() => {
    if (activeFloorId === 'all') return Infinity;
    const f = floors.find((fl) => fl.id === activeFloorId);
    return f ? f.levelIndex : Infinity;
  }, [floors, activeFloorId]);

  const floorLevelMap = useMemo(
    () => new Map(floors.map((f) => [f.id, f.levelIndex])),
    [floors]
  );

  const visibleBoxes = useMemo(() => {
    return geometry.boxes.filter((box) => {
      // Animated door leaves and sliding window sashes are rendered by InteractiveOpenings
      if (box.role === 'door-leaf' || box.role === 'window-glass') {
        return false;
      }
      // In dollhouse mode, hide roof so top floor interiors are open to inspection
      if (viewMode === 'dollhouse' && box.role === 'roof') {
        return false;
      }
      // If a lower floor is isolated in 3D/dollhouse mode, hide floors above it
      if (
        viewMode !== 'walkthrough' &&
        activeLevelIndex < Infinity &&
        box.floorId
      ) {
        const level = floorLevelMap.get(box.floorId);
        if (level !== undefined && level > activeLevelIndex) {
          return false;
        }
        if (box.role === 'roof') return false;
      }
      return true;
    });
  }, [geometry.boxes, viewMode, activeLevelIndex, floorLevelMap]);

  const handleBoxClick = (e: ThreeEvent<MouseEvent>, box: BoxMeshSpec) => {
    if (viewMode === 'walkthrough') return;
    e.stopPropagation();
    onSelect({ kind: box.entityKind, id: box.entityId });
  };

  return (
    <group>
      {/* Surrounding terrain & manicured plot lawn */}
      <mesh
        position={[0, -0.05, 0]}
        receiveShadow
        onClick={(e) => {
          if (viewMode === 'walkthrough') return;
          e.stopPropagation();
          onSelect({ kind: 'project', id: 'project' });
        }}
      >
        <boxGeometry args={[90, 0.1, 90]} />
        <meshStandardMaterial color="#3c4f37" roughness={0.96} metalness={0} />
      </mesh>

      <mesh position={[0, 0.002, 0]} receiveShadow>
        <boxGeometry args={[plotWidth, 0.004, plotLength]} />
        <meshStandardMaterial
          color={MATERIAL_CATALOG['grass-lawn'].color}
          roughness={MATERIAL_CATALOG['grass-lawn'].roughness}
          metalness={0}
        />
      </mesh>

      {/* Procedural architectural boxes */}
      {visibleBoxes.map((box) => {
        const mat = MATERIAL_CATALOG[box.material] ?? MATERIAL_CATALOG['concrete-smooth'];
        const maps = getMaterialMaps(mat.pattern);
        const isSelected =
          selected !== null &&
          selected.id === box.entityId &&
          selected.kind === box.entityKind;

        return (
          <mesh
            key={box.id}
            position={box.center}
            rotation={[0, box.rotationY, 0]}
            castShadow={box.castShadow}
            receiveShadow={box.receiveShadow}
            onClick={(e) => handleBoxClick(e, box)}
          >
            <boxGeometry args={box.size} />
            {mat.transparent ? (
              <meshPhysicalMaterial
                color={mat.color}
                roughness={mat.roughness}
                metalness={mat.metalness}
                reflectivity={0.92}
                ior={1.5}
                transparent
                opacity={mat.opacity ?? 0.3}
                depthWrite={false}
              />
            ) : (
              <meshStandardMaterial
                color={mat.color}
                map={maps?.map}
                bumpMap={maps?.bumpMap}
                bumpScale={mat.bumpScale ?? 0.008}
                roughnessMap={maps?.roughnessMap}
                roughness={mat.roughness}
                metalness={mat.metalness}
                emissive={isSelected ? '#38bdf8' : '#000000'}
                emissiveIntensity={isSelected ? 0.16 : 0}
              />
            )}
          </mesh>
        );
      })}

      {/* Trees & Palm Landscaping */}
      {exterior
        .filter((ext) => ext.kind === 'tree')
        .map((tree) => {
          const isSelected =
            selected?.kind === 'exterior' && selected.id === tree.id;
          const isPalm = tree.name.toLowerCase().includes('palm');
          return (
            <group
              key={tree.id}
              position={tree.position}
              onClick={(e) => {
                if (viewMode === 'walkthrough') return;
                e.stopPropagation();
                onSelect({ kind: 'exterior', id: tree.id });
              }}
            >
              {isPalm ? (
                <PalmTreeMesh h={tree.dimensions[1]} isSelected={isSelected} />
              ) : (
                <CanopyTreeMesh
                  w={tree.dimensions[0]}
                  h={tree.dimensions[1]}
                  isSelected={isSelected}
                />
              )}
            </group>
          );
        })}

      {/* Optional Physics Collider Wireframe Overlay */}
      {showColliders &&
        geometry.boxes
          .filter((b) => b.collidable)
          .map((box) => (
            <mesh
              key={`col_${box.id}`}
              position={box.center}
              rotation={[0, box.rotationY, 0]}
            >
              <boxGeometry args={box.size} />
              <meshBasicMaterial color="#22d3ee" wireframe transparent opacity={0.35} />
            </mesh>
          ))}
    </group>
  );
}

function PalmTreeMesh({ h, isSelected }: { h: number; isSelected: boolean }) {
  const trunkH = h * 0.78;
  const fronds = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  return (
    <group>
      <mesh position={[0, trunkH * 0.5, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.1, 0.18, trunkH, 10]} />
        <meshStandardMaterial
          color="#6b5644"
          roughness={0.92}
          emissive={isSelected ? '#38bdf8' : '#000000'}
          emissiveIntensity={isSelected ? 0.2 : 0}
        />
      </mesh>
      <group position={[0, trunkH, 0]}>
        {fronds.map((idx) => {
          const angle = (idx / fronds.length) * Math.PI * 2;
          const droop = idx % 2 === 0 ? 0.42 : 0.22;
          return (
            <group key={idx} rotation={[0, angle, 0]}>
              <mesh
                position={[0.85, 0.18 - droop * 0.4, 0]}
                rotation={[0, 0, -droop]}
                castShadow
              >
                <boxGeometry args={[1.7, 0.03, 0.36]} />
                <meshStandardMaterial color="#2d4c25" roughness={0.86} />
              </mesh>
              <mesh
                position={[1.55, -0.1 - droop * 0.65, 0]}
                rotation={[0, 0, -droop - 0.32]}
                castShadow
              >
                <boxGeometry args={[0.9, 0.025, 0.24]} />
                <meshStandardMaterial color="#36592d" roughness={0.86} />
              </mesh>
            </group>
          );
        })}
      </group>
    </group>
  );
}

function CanopyTreeMesh({
  w,
  h,
  isSelected,
}: {
  w: number;
  h: number;
  isSelected: boolean;
}) {
  const trunkH = h * 0.48;
  const foliageMaps = getMaterialMaps('foliage');
  const leafBranches: [number, number, number, number, number, number, string][] = [
    [0, trunkH + 0.9, 0, 1.35, 0.25, 1.15, '#2b4924'],
    [-0.55, trunkH + 0.65, 0.38, 1.05, 0.22, 0.95, '#35562b'],
    [0.58, trunkH + 0.72, -0.35, 1.1, 0.22, 0.9, '#243f1f'],
    [0.2, trunkH + 1.45, 0.25, 1.0, 0.2, 0.95, '#3d6131'],
    [-0.35, trunkH + 1.25, -0.38, 0.95, 0.2, 0.85, '#2e4e27'],
    [0.42, trunkH + 0.45, 0.45, 0.85, 0.18, 0.8, '#335329'],
    [-0.2, trunkH + 1.75, -0.1, 0.75, 0.18, 0.75, '#3b5e30'],
    [0.12, trunkH + 1.15, -0.55, 0.88, 0.2, 0.82, '#294522'],
  ];

  return (
    <group>
      <mesh position={[0, trunkH / 2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.11, 0.2, trunkH, 10]} />
        <meshStandardMaterial
          color="#4d3726"
          roughness={0.92}
          emissive={isSelected ? '#38bdf8' : '#000000'}
          emissiveIntensity={isSelected ? 0.2 : 0}
        />
      </mesh>
      {/* Secondary limbs */}
      <mesh position={[-0.28, trunkH + 0.25, 0.15]} rotation={[0.2, 0, 0.45]} castShadow>
        <cylinderGeometry args={[0.04, 0.08, 0.9, 6]} />
        <meshStandardMaterial color="#4d3726" roughness={0.92} />
      </mesh>
      <mesh position={[0.28, trunkH + 0.3, -0.15]} rotation={[-0.2, 0, -0.45]} castShadow>
        <cylinderGeometry args={[0.04, 0.08, 0.9, 6]} />
        <meshStandardMaterial color="#4d3726" roughness={0.92} />
      </mesh>
      {/* Layered irregular foliage boughs */}
      {leafBranches.map(([cx, cy, cz, bw, bh, bd, color], idx) => (
        <mesh
          key={idx}
          position={[cx * (w * 0.55), cy, cz * (w * 0.55)]}
          rotation={[(idx % 3 - 1) * 0.18, idx * 0.7, ((idx + 1) % 3 - 1) * 0.14]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[bw * (w * 0.55), bh * 1.4, bd * (w * 0.55)]} />
          <meshStandardMaterial
            color={color}
            map={foliageMaps?.map}
            bumpMap={foliageMaps?.bumpMap}
            bumpScale={0.03}
            roughness={0.92}
          />
        </mesh>
      ))}
    </group>
  );
}
