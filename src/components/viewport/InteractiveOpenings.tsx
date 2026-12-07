import { type ThreeEvent, useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import type {
  DoorAssemblySpec,
  GeneratedHouseGeometry,
  WindowAssemblySpec,
} from '@/engine/geometry/types';
import {
  DOOR_GLB_URL,
  instantiateStyledGlbGroup,
  useCachedGlbTemplate,
} from '@/engine/assets/glbAssetCache';
import { MATERIAL_CATALOG } from '@/engine/materials/catalog';
import type { FloorConfig, SelectableEntity, ViewMode } from '@/engine/schema/types';

interface InteractiveOpeningsProps {
  geometry: GeneratedHouseGeometry;
  floors: FloorConfig[];
  viewMode: ViewMode;
  activeFloorId: string | 'all';
  selected: SelectableEntity | null;
  highlightedId: string | null;
  onSelect: (entity: SelectableEntity) => void;
  onToggleOpening: (openingId: string) => void;
}

export function InteractiveOpenings({
  geometry,
  floors,
  viewMode,
  activeFloorId,
  selected,
  highlightedId,
  onSelect,
  onToggleOpening,
}: InteractiveOpeningsProps) {
  const floorLevelMap = useMemo(
    () => new Map(floors.map((f) => [f.id, f.levelIndex])),
    [floors]
  );

  const activeLevelIndex = useMemo(() => {
    if (activeFloorId === 'all') return Infinity;
    return floorLevelMap.get(activeFloorId) ?? Infinity;
  }, [floorLevelMap, activeFloorId]);

  const isFloorVisible = (floorId: string) => {
    if (viewMode === 'walkthrough' || activeLevelIndex === Infinity) return true;
    const lvl = floorLevelMap.get(floorId);
    return lvl === undefined || lvl <= activeLevelIndex;
  };

  return (
    <group>
      {geometry.doors
        .filter((d) => isFloorVisible(d.floorId))
        .map((door) => (
          <AnimatedDoor
            key={door.id}
            door={door}
            viewMode={viewMode}
            isSelected={
              selected?.kind === 'opening' && selected.id === door.openingId
            }
            isHighlighted={highlightedId === door.openingId}
            onSelect={onSelect}
            onToggleOpening={onToggleOpening}
          />
        ))}

      {geometry.windows
        .filter((w) => isFloorVisible(w.floorId))
        .map((win) => (
          <AnimatedWindow
            key={win.id}
            win={win}
            viewMode={viewMode}
            isSelected={
              selected?.kind === 'opening' && selected.id === win.openingId
            }
            isHighlighted={highlightedId === win.openingId}
            onSelect={onSelect}
            onToggleOpening={onToggleOpening}
          />
        ))}
    </group>
  );
}

function AnimatedDoor({
  door,
  viewMode,
  isSelected,
  isHighlighted,
  onSelect,
  onToggleOpening,
}: {
  door: DoorAssemblySpec;
  viewMode: ViewMode;
  isSelected: boolean;
  isHighlighted: boolean;
  onSelect: (entity: SelectableEntity) => void;
  onToggleOpening: (openingId: string) => void;
}) {
  const hingeGroupRef = useRef<THREE.Group>(null);
  const swingSign = door.hingeSide === 'left' ? 1 : -1;
  const targetAngle =
    door.wallAngleY +
    (door.isOpen ? ((door.openAngleDeg * Math.PI) / 180) * swingSign : 0);

  useFrame((_, delta) => {
    if (!hingeGroupRef.current) return;
    hingeGroupRef.current.rotation.y = THREE.MathUtils.lerp(
      hingeGroupRef.current.rotation.y,
      targetAngle,
      Math.min(1, delta * 10)
    );
  });

  const leafMat = MATERIAL_CATALOG[door.leafMaterial];
  const leafOffsetX = -door.hingeSign * (door.innerWidth / 2);
  const handleOffsetX = -door.hingeSign * (door.innerWidth - 0.12);
  const isSolidDoor = door.leafMaterial !== 'glass-clear';
  const doorGlbTemplate = useCachedGlbTemplate(isSolidDoor ? DOOR_GLB_URL : null);
  const emissive = isHighlighted ? '#34d399' : isSelected ? '#38bdf8' : '#000000';
  const emissiveIntensity = isHighlighted ? 0.22 : isSelected ? 0.18 : 0;

  const styledDoorGlb = useMemo(() => {
    if (!doorGlbTemplate) return null;
    return instantiateStyledGlbGroup(doorGlbTemplate, {
      primaryMaterial: door.leafMaterial,
      secondaryMaterial: door.leafMaterial,
      emissive,
      emissiveIntensity,
    });
  }, [doorGlbTemplate, door.leafMaterial, emissive, emissiveIntensity]);

  const handleLeafClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (viewMode === 'walkthrough') {
      onToggleOpening(door.openingId);
    } else {
      onSelect({ kind: 'opening', id: door.openingId });
    }
  };

  const handleKnobClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onToggleOpening(door.openingId);
    if (viewMode !== 'walkthrough') {
      onSelect({ kind: 'opening', id: door.openingId });
    }
  };

  return (
    <group
      ref={hingeGroupRef}
      position={door.hingePivot}
      rotation={[0, targetAngle, 0]}
    >
      {/* Door leaf (cached GLB paneled leaf when loaded, procedural fallback always ready) */}
      {doorGlbTemplate && styledDoorGlb ? (
        <primitive
          object={styledDoorGlb}
          position={[
            leafOffsetX,
            -doorGlbTemplate.boundsMinY *
              (door.innerHeight / Math.max(0.05, doorGlbTemplate.boundsSize.y)),
            0,
          ]}
          scale={[
            door.innerWidth / Math.max(0.05, doorGlbTemplate.boundsSize.x),
            door.innerHeight / Math.max(0.05, doorGlbTemplate.boundsSize.y),
            0.052 / Math.max(0.05, doorGlbTemplate.boundsSize.z),
          ]}
          onClick={handleLeafClick}
        />
      ) : (
        <mesh
          position={[leafOffsetX, door.innerHeight / 2, 0]}
          castShadow
          receiveShadow
          onClick={handleLeafClick}
        >
          <boxGeometry args={[door.innerWidth, door.innerHeight, 0.045]} />
          <meshStandardMaterial
            color={leafMat.color}
            roughness={leafMat.roughness}
            metalness={leafMat.metalness}
            emissive={emissive}
            emissiveIntensity={emissiveIntensity}
          />
        </mesh>
      )}

      {/* Dual brass handles (click handle in any mode to swing door) */}
      <mesh
        position={[handleOffsetX, 1.02, 0.04]}
        onClick={handleKnobClick}
      >
        <boxGeometry args={[0.13, 0.032, 0.035]} />
        <meshStandardMaterial color="#d4af37" metalness={0.88} roughness={0.25} />
      </mesh>
      <mesh
        position={[handleOffsetX, 1.02, -0.04]}
        onClick={handleKnobClick}
      >
        <boxGeometry args={[0.13, 0.032, 0.035]} />
        <meshStandardMaterial color="#d4af37" metalness={0.88} roughness={0.25} />
      </mesh>
    </group>
  );
}

function AnimatedWindow({
  win,
  viewMode,
  isSelected,
  isHighlighted,
  onSelect,
  onToggleOpening,
}: {
  win: WindowAssemblySpec;
  viewMode: ViewMode;
  isSelected: boolean;
  isHighlighted: boolean;
  onSelect: (entity: SelectableEntity) => void;
  onToggleOpening: (openingId: string) => void;
}) {
  const sashGroupRef = useRef<THREE.Group>(null);
  const paneWidth = win.innerWidth * 0.5;
  const closedX = paneWidth * 0.5;
  const openX = -paneWidth * 0.36;
  const targetX = win.isOpen ? openX : closedX;

  useFrame((_, delta) => {
    if (!sashGroupRef.current) return;
    sashGroupRef.current.position.x = THREE.MathUtils.lerp(
      sashGroupRef.current.position.x,
      targetX,
      Math.min(1, delta * 9)
    );
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (viewMode === 'walkthrough') {
      onToggleOpening(win.openingId);
    } else {
      onSelect({ kind: 'opening', id: win.openingId });
    }
  };

  return (
    <group position={win.center} rotation={[0, win.wallAngleY, 0]}>
      {/* Fixed glazing pane */}
      <mesh position={[-paneWidth * 0.5, 0, -0.012]} onClick={handleClick}>
        <boxGeometry args={[paneWidth, win.innerHeight, 0.018]} />
        <meshPhysicalMaterial
          color="#bfe3f5"
          roughness={0.08}
          metalness={0.12}
          transparent
          opacity={0.35}
          depthWrite={false}
        />
      </mesh>

      {/* Movable sliding sash pane */}
      <group ref={sashGroupRef} position={[targetX, 0, 0.012]}>
        <mesh onClick={handleClick}>
          <boxGeometry args={[paneWidth, win.innerHeight, 0.018]} />
          <meshPhysicalMaterial
            color={isHighlighted ? '#a7f3d0' : isSelected ? '#7dd3fc' : '#cbe8f7'}
            roughness={0.08}
            metalness={0.12}
            transparent
            opacity={0.42}
            depthWrite={false}
          />
        </mesh>
        {/* Sash pull stile */}
        <mesh position={[paneWidth * 0.46, 0, 0]} onClick={handleClick}>
          <boxGeometry args={[0.04, win.innerHeight, 0.032]} />
          <meshStandardMaterial color="#232830" roughness={0.4} metalness={0.75} />
        </mesh>
      </group>
    </group>
  );
}
