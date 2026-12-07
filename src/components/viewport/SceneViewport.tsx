import { OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { ArchitecturalDetails } from '@/components/viewport/ArchitecturalDetails';
import { ArchitecturalSky } from '@/components/viewport/ArchitecturalSky';
import { FurnitureModels } from '@/components/viewport/FurnitureModels';
import { HouseMesh } from '@/components/viewport/HouseMesh';
import { InteractiveFixtures } from '@/components/viewport/InteractiveFixtures';
import { InteractiveOpenings } from '@/components/viewport/InteractiveOpenings';
import { NavigationOverlay3D } from '@/components/viewport/NavigationOverlay3D';
import { WalkthroughController } from '@/components/viewport/WalkthroughController';
import type { GeneratedHouseGeometry } from '@/engine/geometry/types';
import { LIGHTING_PRESETS } from '@/engine/lighting/presets';
import { useProjectStore } from '@/store/useProjectStore';

interface SceneViewportProps {
  geometry: GeneratedHouseGeometry;
}

function OrbitCameraManager() {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera } = useThree();
  const viewMode = useProjectStore((s) => s.viewMode);
  const orientationDeg = useProjectStore((s) => s.project.plot.orientationDeg);
  const cameraResetToken = useProjectStore((s) => s.cameraResetToken);
  const isDraggingFurniture = useProjectStore((s) => s.isDraggingFurniture);

  useEffect(() => {
    if (viewMode === 'walkthrough' || viewMode === 'plan2d') return;
    if (viewMode === 'dollhouse') {
      camera.position.set(11, 15.0, 14);
      controlsRef.current?.target.set(0, 2.0, 0);
    } else {
      const rad = ((Math.round(orientationDeg / 90) * 90) * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const bx = 0.6;
      const bz = 24.5;
      camera.position.set(bx * cos + bz * sin, 4.0, -bx * sin + bz * cos);
      controlsRef.current?.target.set(0, 2.8, 0);
    }
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = 48;
      camera.updateProjectionMatrix();
    }
    controlsRef.current?.update();
  }, [viewMode, orientationDeg, cameraResetToken, camera]);

  if (viewMode === 'walkthrough' || viewMode === 'plan2d') {
    return null;
  }

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={!isDraggingFurniture}
      enableDamping
      dampingFactor={0.08}
      minDistance={3}
      maxDistance={46}
      maxPolarAngle={Math.PI / 2 - 0.03}
    />
  );
}

function FpsMonitor() {
  const setFpsEstimate = useProjectStore((s) => s.setFpsEstimate);
  const frames = useRef(0);
  const elapsed = useRef(0);

  useFrame((_, delta) => {
    frames.current += 1;
    elapsed.current += delta;
    if (elapsed.current >= 0.75) {
      const fps = Math.round(frames.current / elapsed.current);
      setFpsEstimate(fps);
      frames.current = 0;
      elapsed.current = 0;
    }
  });

  return null;
}

export function SceneViewport({ geometry }: SceneViewportProps) {
  const project = useProjectStore((s) => s.project);
  const viewMode = useProjectStore((s) => s.viewMode);
  const activeFloorId = useProjectStore((s) => s.activeFloorId);
  const lightingPreset = useProjectStore((s) => s.lightingPreset);
  const selected = useProjectStore((s) => s.selected);
  const showColliders = useProjectStore((s) => s.showColliders);
  const highlightedId = useProjectStore(
    (s) => s.walkthrough.activeTarget?.id ?? null
  );
  const selectEntity = useProjectStore((s) => s.selectEntity);
  const toggleOpeningOpen = useProjectStore((s) => s.toggleOpeningOpen);
  const toggleFixture = useProjectStore((s) => s.toggleFixture);
  const toggleFurnitureActive = useProjectStore((s) => s.toggleFurnitureActive);

  const env =
    LIGHTING_PRESETS[lightingPreset] ??
    LIGHTING_PRESETS.twilight ??
    LIGHTING_PRESETS.day;

  const floorMap = useMemo(
    () => new Map(project.floors.map((f) => [f.id, f])),
    [project.floors]
  );

  return (
    <Canvas
      shadows="soft"
      dpr={[1, 2]}
      gl={{
        antialias: true,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: env.exposure,
      }}
      camera={{ position: [0.6, 4.0, 24.5], fov: 46, near: 0.08, far: 180 }}
    >
      <color attach="background" args={[env.skyColor]} />
      <fog attach="fog" args={[env.fogColor, env.fogNear, env.fogFar]} />

      <Suspense fallback={null}>
        <ArchitecturalSky env={env} />
      </Suspense>

      <ambientLight intensity={env.ambientIntensity} />
      <hemisphereLight
        args={[env.hemiSkyColor, env.hemiGroundColor, env.hemiIntensity]}
      />
      <directionalLight
        position={env.sunPosition}
        color={env.sunColor}
        intensity={env.sunIntensity}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
        shadow-camera-near={1}
        shadow-camera-far={65}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />

      {/* Per-room indoor architectural ceiling lights */}
      {project.rooms.map((room) => {
        if (!room.lightOn) return null;
        const floor = floorMap.get(room.floorId);
        if (!floor) return null;
        const cx = room.bounds.x + room.bounds.width / 2;
        const cz = room.bounds.z + room.bounds.depth / 2;
        const cy = floor.elevation + floor.ceilingHeight - 0.25;
        const intensity = (room.lightIntensity ?? 1.0) * 6.0 * env.indoorLightMultiplier;

        return (
          <pointLight
            key={`light_${room.id}`}
            position={[cx, cy, cz]}
            color={room.lightColor ?? '#fff1d6'}
            intensity={intensity}
            distance={11}
            decay={1.8}
          />
        );
      })}

      <Suspense fallback={null}>
        <HouseMesh
          geometry={geometry}
          floors={project.floors}
          exterior={project.exterior}
          plotWidth={project.plot.width}
          plotLength={project.plot.length}
          viewMode={viewMode}
          activeFloorId={activeFloorId}
          selected={selected}
          showColliders={showColliders}
          onSelect={selectEntity}
        />

        <ArchitecturalDetails
          project={project}
          viewMode={viewMode}
          activeFloorId={activeFloorId}
          lightingPreset={lightingPreset}
        />

        <InteractiveOpenings
          geometry={geometry}
          floors={project.floors}
          viewMode={viewMode}
          activeFloorId={activeFloorId}
          selected={selected}
          highlightedId={viewMode === 'walkthrough' ? highlightedId : null}
          onSelect={selectEntity}
          onToggleOpening={toggleOpeningOpen}
        />

        <InteractiveFixtures
          fixtures={project.fixtures}
          floors={project.floors}
          rooms={project.rooms}
          viewMode={viewMode}
          activeFloorId={activeFloorId}
          selected={selected}
          highlightedId={viewMode === 'walkthrough' ? highlightedId : null}
          onSelect={selectEntity}
          onToggleFixture={toggleFixture}
        />

        <FurnitureModels
          furniture={project.furniture}
          floors={project.floors}
          viewMode={viewMode}
          activeFloorId={activeFloorId}
          selected={selected}
          highlightedId={viewMode === 'walkthrough' ? highlightedId : null}
          onSelect={selectEntity}
          onToggleFurnitureActive={toggleFurnitureActive}
        />
      </Suspense>

      <OrbitCameraManager />
      <NavigationOverlay3D />
      <WalkthroughController project={project} geometry={geometry} />
      <FpsMonitor />
    </Canvas>
  );
}
