import { type ThreeEvent, useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { MATERIAL_CATALOG } from '@/engine/materials/catalog';
import type {
  FloorConfig,
  InteractiveFixture,
  RoomConfig,
  SelectableEntity,
  ViewMode,
} from '@/engine/schema/types';

interface InteractiveFixturesProps {
  fixtures: InteractiveFixture[];
  floors: FloorConfig[];
  rooms: RoomConfig[];
  viewMode: ViewMode;
  activeFloorId: string | 'all';
  selected: SelectableEntity | null;
  highlightedId: string | null;
  onSelect: (entity: SelectableEntity) => void;
  onToggleFixture: (fixtureId: string) => void;
}

export function InteractiveFixtures({
  fixtures,
  floors,
  rooms,
  viewMode,
  activeFloorId,
  selected,
  highlightedId,
  onSelect,
  onToggleFixture,
}: InteractiveFixturesProps) {
  const floorMap = useMemo(() => new Map(floors.map((f) => [f.id, f])), [floors]);
  const roomMap = useMemo(() => new Map(rooms.map((r) => [r.id, r])), [rooms]);

  const activeLevelIndex = useMemo(() => {
    if (activeFloorId === 'all') return Infinity;
    return floorMap.get(activeFloorId)?.levelIndex ?? Infinity;
  }, [floorMap, activeFloorId]);

  const visibleFixtures = useMemo(() => {
    return fixtures.filter((fx) => {
      if (viewMode !== 'walkthrough' && activeLevelIndex < Infinity) {
        const lvl = floorMap.get(fx.floorId)?.levelIndex;
        if (lvl !== undefined && lvl > activeLevelIndex) return false;
      }
      return true;
    });
  }, [fixtures, floorMap, viewMode, activeLevelIndex]);

  return (
    <group>
      {visibleFixtures.map((fix) => {
        const floorElev = floorMap.get(fix.floorId)?.elevation ?? 0;
        const isSelected =
          selected?.kind === 'fixture' && selected.id === fix.id;
        const isHighlighted = highlightedId === fix.id;

        const handleClick = (e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          if (viewMode === 'walkthrough') {
            onToggleFixture(fix.id);
          } else {
            onSelect({ kind: 'fixture', id: fix.id });
          }
        };

        const worldPos: [number, number, number] = [
          fix.position[0],
          floorElev + fix.position[1],
          fix.position[2],
        ];

        if (fix.kind === 'light-switch') {
          const targetRoom = fix.targetRoomId
            ? roomMap.get(fix.targetRoomId)
            : undefined;
          const isLit = targetRoom ? targetRoom.lightOn : fix.isOn;
          return (
            <LightSwitchMesh
              key={fix.id}
              position={worldPos}
              rotationY={fix.rotationY}
              isLit={isLit}
              isSelected={isSelected}
              isHighlighted={isHighlighted}
              onClick={handleClick}
            />
          );
        }

        if (fix.kind === 'ceiling-fan') {
          return (
            <CeilingFanMesh
              key={fix.id}
              fixture={fix}
              position={worldPos}
              isSelected={isSelected}
              isHighlighted={isHighlighted}
              onClick={handleClick}
            />
          );
        }

        if (fix.kind === 'curtain') {
          return (
            <CurtainMesh
              key={fix.id}
              fixture={fix}
              position={worldPos}
              isSelected={isSelected}
              isHighlighted={isHighlighted}
              onClick={handleClick}
            />
          );
        }

        return null;
      })}
    </group>
  );
}

function LightSwitchMesh({
  position,
  rotationY,
  isLit,
  isSelected,
  isHighlighted,
  onClick,
}: {
  position: [number, number, number];
  rotationY: number;
  isLit: boolean;
  isSelected: boolean;
  isHighlighted: boolean;
  onClick: (e: ThreeEvent<MouseEvent>) => void;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]} onClick={onClick}>
      {/* Faceplate */}
      <mesh castShadow>
        <boxGeometry args={[0.1, 0.145, 0.024]} />
        <meshStandardMaterial
          color="#f1f5f9"
          roughness={0.35}
          emissive={isHighlighted ? '#34d399' : isSelected ? '#38bdf8' : '#000000'}
          emissiveIntensity={isHighlighted ? 0.35 : isSelected ? 0.25 : 0}
        />
      </mesh>
      {/* Rocker switch */}
      <mesh position={[0, 0, 0.015]} rotation={[isLit ? -0.22 : 0.22, 0, 0]}>
        <boxGeometry args={[0.042, 0.068, 0.016]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.4} />
      </mesh>
      {/* Pilot LED */}
      <mesh position={[0, 0.048, 0.014]}>
        <boxGeometry args={[0.016, 0.008, 0.006]} />
        <meshStandardMaterial
          color={isLit ? '#fbbf24' : '#475569'}
          emissive={isLit ? '#fbbf24' : '#000000'}
          emissiveIntensity={isLit ? 1.4 : 0}
        />
      </mesh>
    </group>
  );
}

function CeilingFanMesh({
  fixture,
  position,
  isSelected,
  isHighlighted,
  onClick,
}: {
  fixture: InteractiveFixture;
  position: [number, number, number];
  isSelected: boolean;
  isHighlighted: boolean;
  onClick: (e: ThreeEvent<MouseEvent>) => void;
}) {
  const rotorRef = useRef<THREE.Group>(null);
  const speedRef = useRef(fixture.isOn ? 8.5 : 0);
  const span = fixture.dimensions[0];
  const bladeMat = MATERIAL_CATALOG[fixture.material ?? 'wood-walnut'];

  useFrame((_, delta) => {
    const targetSpeed = fixture.isOn ? 8.5 : 0;
    speedRef.current = THREE.MathUtils.lerp(
      speedRef.current,
      targetSpeed,
      Math.min(1, delta * 3.0)
    );
    if (rotorRef.current && speedRef.current > 0.01) {
      rotorRef.current.rotation.y += speedRef.current * delta;
    }
  });

  return (
    <group position={position} onClick={onClick}>
      {/* Ceiling mount & downrod */}
      <mesh position={[0, 0.22, 0]}>
        <cylinderGeometry args={[0.07, 0.08, 0.06, 14]} />
        <meshStandardMaterial color="#232830" metalness={0.7} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.1, 0]}>
        <cylinderGeometry args={[0.02, 0.02, 0.24, 10]} />
        <meshStandardMaterial color="#232830" metalness={0.7} roughness={0.35} />
      </mesh>

      {/* Spinning rotor hub + 4 blades */}
      <group ref={rotorRef} position={[0, -0.02, 0]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.14, 0.12, 0.09, 18]} />
          <meshStandardMaterial
            color="#232830"
            metalness={0.75}
            roughness={0.3}
            emissive={isHighlighted ? '#34d399' : isSelected ? '#38bdf8' : '#000000'}
            emissiveIntensity={isHighlighted ? 0.3 : isSelected ? 0.25 : 0}
          />
        </mesh>
        {[0, 1, 2, 3].map((idx) => (
          <group key={idx} rotation={[0, (idx * Math.PI) / 2, 0]}>
            <mesh
              position={[span * 0.28, 0, 0]}
              rotation={[0.12, 0, 0]}
              castShadow
            >
              <boxGeometry args={[span * 0.44, 0.016, 0.13]} />
              <meshStandardMaterial
                color={bladeMat.color}
                roughness={bladeMat.roughness}
                emissive={isHighlighted ? '#34d399' : '#000000'}
                emissiveIntensity={isHighlighted ? 0.15 : 0}
              />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

function CurtainMesh({
  fixture,
  position,
  isSelected,
  isHighlighted,
  onClick,
}: {
  fixture: InteractiveFixture;
  position: [number, number, number];
  isSelected: boolean;
  isHighlighted: boolean;
  onClick: (e: ThreeEvent<MouseEvent>) => void;
}) {
  const leftPanelRef = useRef<THREE.Mesh>(null);
  const rightPanelRef = useRef<THREE.Mesh>(null);
  const openProgressRef = useRef(fixture.isOn ? 1 : 0);

  const [totalW, totalH, depth] = fixture.dimensions;
  const fabric = MATERIAL_CATALOG[fixture.material ?? 'fabric-linen'];

  useFrame((_, delta) => {
    const target = fixture.isOn ? 1 : 0;
    openProgressRef.current = THREE.MathUtils.lerp(
      openProgressRef.current,
      target,
      Math.min(1, delta * 7)
    );
    const t = openProgressRef.current;
    // Closed: each panel spans 0.505 of totalW; Open: gathered to 0.20 of totalW at sides
    const closedWidth = totalW * 0.505;
    const openWidth = totalW * 0.2;
    const curW = THREE.MathUtils.lerp(closedWidth, openWidth, t);
    const scaleX = curW / closedWidth;
    const centerOffset = totalW * 0.5 - curW * 0.5;

    if (leftPanelRef.current) {
      leftPanelRef.current.position.x = -centerOffset;
      leftPanelRef.current.scale.x = scaleX;
    }
    if (rightPanelRef.current) {
      rightPanelRef.current.position.x = centerOffset;
      rightPanelRef.current.scale.x = scaleX;
    }
  });

  const basePanelW = totalW * 0.505;

  return (
    <group position={position} rotation={[0, fixture.rotationY, 0]} onClick={onClick}>
      {/* Curtain track rod */}
      <mesh position={[0, totalH / 2 + 0.04, 0]} castShadow>
        <boxGeometry args={[totalW + 0.18, 0.025, 0.025]} />
        <meshStandardMaterial color="#232830" metalness={0.8} roughness={0.32} />
      </mesh>

      {/* Left curtain drape */}
      <mesh
        ref={leftPanelRef}
        position={[-totalW * 0.25, 0, 0]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[basePanelW, totalH, depth]} />
        <meshStandardMaterial
          color={fabric.color}
          roughness={fabric.roughness}
          emissive={isHighlighted ? '#34d399' : isSelected ? '#38bdf8' : '#000000'}
          emissiveIntensity={isHighlighted ? 0.2 : isSelected ? 0.18 : 0}
        />
      </mesh>

      {/* Right curtain drape */}
      <mesh
        ref={rightPanelRef}
        position={[totalW * 0.25, 0, 0]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[basePanelW, totalH, depth]} />
        <meshStandardMaterial
          color={fabric.color}
          roughness={fabric.roughness}
          emissive={isHighlighted ? '#34d399' : isSelected ? '#38bdf8' : '#000000'}
          emissiveIntensity={isHighlighted ? 0.2 : isSelected ? 0.18 : 0}
        />
      </mesh>
    </group>
  );
}
