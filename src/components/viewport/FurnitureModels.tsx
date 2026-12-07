import { type ThreeEvent, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import {
  getGlbUrlForFurniture,
  instantiateStyledGlbGroup,
  preloadPriorityGlbAssets,
  useCachedGlbTemplate,
} from '@/engine/assets/glbAssetCache';
import { MATERIAL_CATALOG } from '@/engine/materials/catalog';
import { getProceduralTexture } from '@/engine/materials/textures';
import { checkFurniturePlacement } from '@/engine/placement/furniturePlacement';
import type {
  FloorConfig,
  FurnitureItem,
  SelectableEntity,
  Vec3,
  ViewMode,
} from '@/engine/schema/types';
import { useProjectStore } from '@/store/useProjectStore';

interface FurnitureModelsProps {
  furniture: FurnitureItem[];
  floors: FloorConfig[];
  viewMode: ViewMode;
  activeFloorId: string | 'all';
  selected: SelectableEntity | null;
  highlightedId: string | null;
  onSelect: (entity: SelectableEntity) => void;
  onToggleFurnitureActive: (furnitureId: string) => void;
}

export function FurnitureModels({
  furniture,
  floors,
  viewMode,
  activeFloorId,
  selected,
  highlightedId,
  onSelect,
  onToggleFurnitureActive,
}: FurnitureModelsProps) {
  const { camera, gl } = useThree();
  const project = useProjectStore((s) => s.project);
  const setDraggingFurniture = useProjectStore((s) => s.setDraggingFurniture);
  const updateFurniturePosition = useProjectStore((s) => s.updateFurniturePosition);

  const dragRef = useRef<{
    id: string;
    floorY: number;
    yOffset: number;
    offsetX: number;
    offsetZ: number;
  } | null>(null);
  const raycasterRef = useRef(new THREE.Raycaster());
  const planeRef = useRef(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));
  const hitPointRef = useRef(new THREE.Vector3());

  const floorMap = useMemo(
    () => new Map(floors.map((f) => [f.id, f])),
    [floors]
  );

  const activeLevelIndex = useMemo(() => {
    if (activeFloorId === 'all') return Infinity;
    return floorMap.get(activeFloorId)?.levelIndex ?? Infinity;
  }, [floorMap, activeFloorId]);

  const visibleItems = useMemo(() => {
    return furniture.filter((item) => {
      if (viewMode !== 'walkthrough' && activeLevelIndex < Infinity) {
        const lvl = floorMap.get(item.floorId)?.levelIndex;
        if (lvl !== undefined && lvl > activeLevelIndex) return false;
      }
      return true;
    });
  }, [furniture, floorMap, viewMode, activeLevelIndex]);

  useEffect(() => {
    preloadPriorityGlbAssets();
  }, []);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const rect = gl.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycasterRef.current.setFromCamera(ndc, camera);
      planeRef.current.constant = -drag.floorY;
      if (raycasterRef.current.ray.intersectPlane(planeRef.current, hitPointRef.current)) {
        const nextPos: Vec3 = [
          hitPointRef.current.x + drag.offsetX,
          drag.yOffset,
          hitPointRef.current.z + drag.offsetZ,
        ];
        updateFurniturePosition(drag.id, nextPos, true);
      }
    };

    const onPointerUp = () => {
      if (dragRef.current) {
        dragRef.current = null;
        setDraggingFurniture(false);
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [camera, gl.domElement, setDraggingFurniture, updateFurniturePosition]);

  return (
    <group>
      {visibleItems.map((item) => {
        const floorElev = floorMap.get(item.floorId)?.elevation ?? 0;
        const isSelected =
          selected?.kind === 'furniture' && selected.id === item.id;
        const isHighlighted = highlightedId === item.id;
        const hasWarning =
          isSelected && checkFurniturePlacement(item, project).length > 0;

        const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
          if (viewMode === 'walkthrough') return;
          if (e.button !== 0) return;
          e.stopPropagation();

          if (!isSelected) {
            onSelect({ kind: 'furniture', id: item.id });
            return;
          }

          // Already selected: drag on horizontal floor plane
          dragRef.current = {
            id: item.id,
            floorY: floorElev + item.position[1],
            yOffset: item.position[1],
            offsetX: item.position[0] - e.point.x,
            offsetZ: item.position[2] - e.point.z,
          };
          setDraggingFurniture(true);
        };

        const handleClick = (e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          if (viewMode === 'walkthrough') {
            if (item.interactive) {
              onToggleFurnitureActive(item.id);
            }
            return;
          }
          onSelect({ kind: 'furniture', id: item.id });
        };

        return (
          <group
            key={item.id}
            position={[
              item.position[0],
              floorElev + item.position[1],
              item.position[2],
            ]}
            rotation={[0, item.rotationY, 0]}
            onPointerDown={handlePointerDown}
            onClick={handleClick}
          >
            <FurnitureAssetRenderer
              item={item}
              isSelected={isSelected}
              isHighlighted={isHighlighted}
              hasWarning={hasWarning}
            />
            {isSelected && viewMode !== 'walkthrough' && (
              <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry
                  args={[
                    Math.max(item.dimensions[0], item.dimensions[2]) * 0.56,
                    Math.max(item.dimensions[0], item.dimensions[2]) * 0.62,
                    32,
                  ]}
                />
                <meshBasicMaterial
                  color={hasWarning ? '#f59e0b' : '#38bdf8'}
                  transparent
                  opacity={0.75}
                />
              </mesh>
            )}
          </group>
        );
      })}
    </group>
  );
}

function FurnitureAssetRenderer({
  item,
  isSelected,
  isHighlighted,
  hasWarning,
}: {
  item: FurnitureItem;
  isSelected: boolean;
  isHighlighted: boolean;
  hasWarning: boolean;
}) {
  const glbUrl = getGlbUrlForFurniture(item.kind);
  const template = useCachedGlbTemplate(glbUrl);

  const emissive = isHighlighted
    ? '#34d399'
    : hasWarning
    ? '#f59e0b'
    : isSelected
    ? '#38bdf8'
    : '#000000';
  const emissiveIntensity =
    isHighlighted || hasWarning ? 0.24 : isSelected ? 0.16 : 0;

  const styledGlb = useMemo(() => {
    if (!template) return null;
    return instantiateStyledGlbGroup(template, {
      primaryMaterial: item.primaryMaterial,
      secondaryMaterial: item.secondaryMaterial,
      emissive,
      emissiveIntensity,
    });
  }, [
    template,
    item.primaryMaterial,
    item.secondaryMaterial,
    emissive,
    emissiveIntensity,
  ]);

  if (template && styledGlb) {
    const [w, h, d] = item.dimensions;
    const sx = w / Math.max(0.05, template.boundsSize.x);
    const sy = h / Math.max(0.05, template.boundsSize.y);
    const sz = d / Math.max(0.05, template.boundsSize.z);
    return (
      <primitive
        object={styledGlb}
        position={[0, -template.boundsMinY * sy, 0]}
        scale={[sx, sy, sz]}
      />
    );
  }

  return (
    <FurnitureComposition
      item={item}
      isSelected={isSelected}
      isHighlighted={isHighlighted}
      hasWarning={hasWarning}
    />
  );
}

function FurnitureComposition({
  item,
  isSelected,
  isHighlighted,
  hasWarning,
}: {
  item: FurnitureItem;
  isSelected: boolean;
  isHighlighted: boolean;
  hasWarning: boolean;
}) {
  const [w, h, d] = item.dimensions;
  const primary = MATERIAL_CATALOG[item.primaryMaterial] ?? MATERIAL_CATALOG['wood-oak'];
  const secondary =
    MATERIAL_CATALOG[item.secondaryMaterial ?? 'wood-walnut'] ??
    MATERIAL_CATALOG['wood-walnut'];
  const primaryTex = getProceduralTexture(primary.pattern);
  const secondaryTex = getProceduralTexture(secondary.pattern);

  const emissive = isHighlighted
    ? '#34d399'
    : hasWarning
    ? '#f59e0b'
    : isSelected
    ? '#38bdf8'
    : '#000000';
  const emissiveIntensity = isHighlighted || hasWarning ? 0.24 : isSelected ? 0.16 : 0;

  switch (item.kind) {
    case 'sofa': {
      const seatH = h * 0.48;
      return (
        <group>
          <mesh position={[0, 0.1, 0]} castShadow receiveShadow>
            <boxGeometry args={[w - 0.08, 0.12, d - 0.08]} />
            <meshStandardMaterial color={secondary.color} map={secondaryTex} roughness={0.6} />
          </mesh>
          <mesh position={[0, seatH * 0.65, 0.05]} castShadow receiveShadow>
            <boxGeometry args={[w - 0.24, seatH * 0.6, d - 0.14]} />
            <meshStandardMaterial
              color={primary.color}
              map={primaryTex}
              roughness={primary.roughness}
              emissive={emissive}
              emissiveIntensity={emissiveIntensity}
            />
          </mesh>
          <mesh position={[0, h * 0.56, -d * 0.38]} castShadow receiveShadow>
            <boxGeometry args={[w, h * 0.78, d * 0.22]} />
            <meshStandardMaterial
              color={primary.color}
              map={primaryTex}
              roughness={primary.roughness}
              emissive={emissive}
              emissiveIntensity={emissiveIntensity}
            />
          </mesh>
          <mesh position={[-w / 2 + 0.09, h * 0.38, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.18, h * 0.56, d]} />
            <meshStandardMaterial color={primary.color} map={primaryTex} roughness={primary.roughness} />
          </mesh>
          <mesh position={[w / 2 - 0.09, h * 0.38, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.18, h * 0.56, d]} />
            <meshStandardMaterial color={primary.color} map={primaryTex} roughness={primary.roughness} />
          </mesh>
        </group>
      );
    }

    case 'armchair':
    case 'chair': {
      const seatY = h * 0.48;
      const legW = Math.min(0.05, w * 0.08);
      const lx = w * 0.42;
      const lz = d * 0.42;
      return (
        <group>
          <mesh position={[0, seatY, 0]} castShadow receiveShadow>
            <boxGeometry args={[w * 0.92, h * 0.14, d * 0.9]} />
            <meshStandardMaterial
              color={primary.color}
              map={primaryTex}
              roughness={primary.roughness}
              emissive={emissive}
              emissiveIntensity={emissiveIntensity}
            />
          </mesh>
          <mesh position={[0, h * 0.76, -d * 0.4]} castShadow receiveShadow>
            <boxGeometry args={[w * 0.92, h * 0.48, d * 0.14]} />
            <meshStandardMaterial
              color={primary.color}
              map={primaryTex}
              roughness={primary.roughness}
              emissive={emissive}
              emissiveIntensity={emissiveIntensity}
            />
          </mesh>
          {[
            [-lx, -lz],
            [lx, -lz],
            [-lx, lz],
            [lx, lz],
          ].map(([px, pz], idx) => (
            <mesh key={idx} position={[px, seatY * 0.45, pz]} castShadow>
              <boxGeometry args={[legW, seatY * 0.9, legW]} />
              <meshStandardMaterial color={secondary.color} roughness={secondary.roughness} />
            </mesh>
          ))}
        </group>
      );
    }

    case 'coffee-table':
    case 'dining-table':
    case 'desk': {
      const topThick = 0.05;
      const legW = 0.055;
      const legH = h - topThick;
      const lx = w / 2 - 0.08;
      const lz = d / 2 - 0.08;
      return (
        <group>
          <mesh position={[0, h - topThick / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[w, topThick, d]} />
            <meshStandardMaterial
              color={primary.color}
              map={primaryTex}
              roughness={primary.roughness}
              metalness={primary.metalness}
              emissive={emissive}
              emissiveIntensity={emissiveIntensity}
            />
          </mesh>
          {[
            [-lx, -lz],
            [lx, -lz],
            [-lx, lz],
            [lx, lz],
          ].map(([px, pz], idx) => (
            <mesh key={idx} position={[px, legH / 2, pz]} castShadow receiveShadow>
              <boxGeometry args={[legW, legH, legW]} />
              <meshStandardMaterial
                color={secondary.color}
                roughness={secondary.roughness}
                metalness={secondary.metalness}
              />
            </mesh>
          ))}
        </group>
      );
    }

    case 'tv-console': {
      const cabH = Math.min(0.48, h * 0.38);
      return (
        <group>
          <mesh position={[0, cabH / 2 + 0.04, 0]} castShadow receiveShadow>
            <boxGeometry args={[w, cabH, d]} />
            <meshStandardMaterial
              color={primary.color}
              map={primaryTex}
              roughness={primary.roughness}
              emissive={emissive}
              emissiveIntensity={emissiveIntensity}
            />
          </mesh>
          <mesh position={[0, cabH + 0.11, -0.04]} castShadow>
            <boxGeometry args={[0.35, 0.14, 0.14]} />
            <meshStandardMaterial color={secondary.color} metalness={0.7} roughness={0.35} />
          </mesh>
          <mesh position={[0, cabH + (h - cabH) * 0.55, -0.04]} castShadow>
            <boxGeometry args={[w * 0.78, (h - cabH) * 0.76, 0.04]} />
            <meshStandardMaterial
              color={item.isActive ? '#1d4ed8' : '#12151c'}
              roughness={0.18}
              metalness={0.4}
              emissive={item.isActive ? '#38bdf8' : '#000000'}
              emissiveIntensity={item.isActive ? 0.65 : 0}
            />
          </mesh>
          {item.isActive && (
            <pointLight
              position={[0, cabH + 0.5, 0.25]}
              color="#7dd3fc"
              intensity={1.1}
              distance={3.5}
              decay={2}
            />
          )}
        </group>
      );
    }

    case 'bed': {
      return (
        <group>
          <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
            <boxGeometry args={[w, 0.24, d]} />
            <meshStandardMaterial color={secondary.color} map={secondaryTex} roughness={secondary.roughness} />
          </mesh>
          <mesh position={[0, h * 0.52, -d / 2 + 0.07]} castShadow receiveShadow>
            <boxGeometry args={[w, h, 0.14]} />
            <meshStandardMaterial color={secondary.color} map={secondaryTex} roughness={secondary.roughness} />
          </mesh>
          <mesh position={[0, 0.38, 0.05]} castShadow receiveShadow>
            <boxGeometry args={[w - 0.12, 0.24, d - 0.22]} />
            <meshStandardMaterial
              color={primary.color}
              map={primaryTex}
              roughness={primary.roughness}
              emissive={emissive}
              emissiveIntensity={emissiveIntensity}
            />
          </mesh>
          <mesh position={[-w * 0.22, 0.55, -d * 0.3]} castShadow>
            <boxGeometry args={[w * 0.36, 0.11, 0.38]} />
            <meshStandardMaterial color="#f5f2eb" roughness={0.9} />
          </mesh>
          <mesh position={[w * 0.22, 0.55, -d * 0.3]} castShadow>
            <boxGeometry args={[w * 0.36, 0.11, 0.38]} />
            <meshStandardMaterial color="#f5f2eb" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.51, d * 0.22]} castShadow>
            <boxGeometry args={[w - 0.1, 0.04, d * 0.42]} />
            <meshStandardMaterial color="#61717d" roughness={0.92} />
          </mesh>
        </group>
      );
    }

    case 'kitchen-counter':
    case 'kitchen-island': {
      const topH = 0.06;
      return (
        <group>
          <mesh position={[0, (h - topH) / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[w - 0.04, h - topH, d - 0.06]} />
            <meshStandardMaterial
              color={primary.color}
              map={primaryTex}
              roughness={primary.roughness}
              emissive={emissive}
              emissiveIntensity={emissiveIntensity}
            />
          </mesh>
          <mesh position={[0, h - topH / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[w, topH, d]} />
            <meshStandardMaterial
              color={secondary.color}
              map={secondaryTex}
              roughness={0.28}
              metalness={0.05}
            />
          </mesh>
        </group>
      );
    }

    case 'vanity': {
      return (
        <group>
          <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
            <boxGeometry args={[w, 0.78, d]} />
            <meshStandardMaterial
              color={primary.color}
              map={primaryTex}
              roughness={primary.roughness}
              emissive={emissive}
              emissiveIntensity={emissiveIntensity}
            />
          </mesh>
          <mesh position={[0, 0.84, 0]} castShadow receiveShadow>
            <boxGeometry args={[w + 0.04, 0.05, d + 0.04]} />
            <meshStandardMaterial color={secondary.color} map={secondaryTex} roughness={0.25} />
          </mesh>
          <mesh position={[0, Math.min(h - 0.42, 1.42), -d / 2 + 0.03]} castShadow>
            <boxGeometry args={[w * 0.85, 0.82, 0.03]} />
            <meshStandardMaterial color="#cfdbe3" roughness={0.08} metalness={0.85} />
          </mesh>
        </group>
      );
    }

    case 'shower': {
      return (
        <group>
          <mesh position={[0, 0.04, 0]} receiveShadow>
            <boxGeometry args={[w, 0.08, d]} />
            <meshStandardMaterial color="#e3e6e8" roughness={0.3} />
          </mesh>
          <mesh position={[0, h / 2, d / 2 - 0.02]}>
            <boxGeometry args={[w, h, 0.025]} />
            <meshPhysicalMaterial color="#bfe3f5" transparent opacity={0.32} roughness={0.06} depthWrite={false} />
          </mesh>
          <mesh position={[-w / 2 + 0.02, h / 2, 0]}>
            <boxGeometry args={[0.025, h, d]} />
            <meshPhysicalMaterial color="#bfe3f5" transparent opacity={0.32} roughness={0.06} depthWrite={false} />
          </mesh>
        </group>
      );
    }

    case 'lamp': {
      return (
        <group>
          <mesh position={[0, 0.03, 0]} castShadow>
            <cylinderGeometry args={[w * 0.38, w * 0.42, 0.06, 16]} />
            <meshStandardMaterial color={primary.color} metalness={0.85} roughness={0.3} />
          </mesh>
          <mesh position={[0, h * 0.45, 0]} castShadow>
            <cylinderGeometry args={[0.02, 0.02, h * 0.85, 10]} />
            <meshStandardMaterial color={primary.color} metalness={0.85} roughness={0.3} />
          </mesh>
          <mesh position={[0, h - 0.16, 0]} castShadow>
            <cylinderGeometry args={[w * 0.38, w * 0.48, 0.32, 18]} />
            <meshStandardMaterial
              color={secondary.color}
              roughness={0.9}
              emissive={item.isActive ? '#ffdfa8' : '#000000'}
              emissiveIntensity={item.isActive ? 0.65 : 0}
            />
          </mesh>
          {item.isActive && (
            <pointLight
              position={[0, h - 0.12, 0]}
              color="#ffd9a0"
              intensity={3.0}
              distance={6.5}
              decay={1.8}
            />
          )}
        </group>
      );
    }

    case 'refrigerator': {
      return (
        <group>
          <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[w, h, d]} />
            <meshStandardMaterial
              color={primary.color}
              roughness={0.32}
              metalness={0.65}
              emissive={emissive}
              emissiveIntensity={emissiveIntensity}
            />
          </mesh>
          <mesh position={[0, h * 0.52, d / 2 + 0.008]}>
            <boxGeometry args={[0.02, h * 0.88, 0.01]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
          <mesh position={[w * 0.18, h * 0.72, d / 2 + 0.012]}>
            <boxGeometry args={[0.08, 0.14, 0.012]} />
            <meshStandardMaterial
              color={item.isActive ? '#34d399' : '#475569'}
              emissive={item.isActive ? '#34d399' : '#000000'}
              emissiveIntensity={item.isActive ? 1.1 : 0}
            />
          </mesh>
        </group>
      );
    }

    case 'plant-pot': {
      return (
        <group>
          <mesh position={[0, h * 0.16, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[w * 0.36, w * 0.26, h * 0.32, 14]} />
            <meshStandardMaterial
              color={primary.color}
              roughness={0.75}
              emissive={emissive}
              emissiveIntensity={emissiveIntensity}
            />
          </mesh>
          <mesh position={[0, h * 0.45, 0]} castShadow>
            <cylinderGeometry args={[0.03, 0.04, h * 0.45, 8]} />
            <meshStandardMaterial color="#5b402c" roughness={0.9} />
          </mesh>
          <mesh position={[0, h * 0.74, 0]} castShadow>
            <dodecahedronGeometry args={[w * 0.46, 1]} />
            <meshStandardMaterial color={secondary.color} roughness={0.88} />
          </mesh>
        </group>
      );
    }

    default:
      return (
        <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[w, h, d]} />
          <meshStandardMaterial
            color={primary.color}
            map={primaryTex}
            roughness={primary.roughness}
            metalness={primary.metalness}
            emissive={emissive}
            emissiveIntensity={emissiveIntensity}
          />
        </mesh>
      );
  }
}
