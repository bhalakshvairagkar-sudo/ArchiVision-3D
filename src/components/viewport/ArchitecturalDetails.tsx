import { useMemo } from 'react';
import { MATERIAL_CATALOG } from '@/engine/materials/catalog';
import { getMaterialMaps } from '@/engine/materials/textures';
import type { LightingPreset, ProjectSchema, ViewMode } from '@/engine/schema/types';

interface ArchitecturalDetailsProps {
  project: ProjectSchema;
  viewMode: ViewMode;
  activeFloorId: string | 'all';
  lightingPreset: LightingPreset;
}

export function ArchitecturalDetails({
  project,
  viewMode,
  activeFloorId,
  lightingPreset,
}: ArchitecturalDetailsProps) {
  const cedarMat = MATERIAL_CATALOG['wood-soffit-cedar'];
  const cedarMaps = useMemo(() => getMaterialMaps(cedarMat.pattern), [cedarMat.pattern]);
  const whiteMat = MATERIAL_CATALOG['concrete-white-frame'];
  const whiteMaps = useMemo(() => getMaterialMaps(whiteMat.pattern), [whiteMat.pattern]);
  const paverMat = MATERIAL_CATALOG['paver-limestone'];
  const paverMaps = useMemo(() => getMaterialMaps(paverMat.pattern), [paverMat.pattern]);

  const sortedFloors = useMemo(
    () => [...project.floors].sort((a, b) => a.levelIndex - b.levelIndex),
    [project.floors]
  );
  const topFloor = sortedFloors[sortedFloors.length - 1];
  const groundFloor = sortedFloors[0];

  const balconyRoom = useMemo(
    () =>
      project.rooms.find(
        (r) => r.floorId === topFloor?.id && r.category === 'balcony'
      ),
    [project.rooms, topFloor?.id]
  );

  const showTopDetails =
    viewMode === 'walkthrough' ||
    activeFloorId === 'all' ||
    activeFloorId === topFloor?.id;

  const isDuskOrNight = lightingPreset !== 'day';
  const ledIntensity = isDuskOrNight ? 1.8 : 0.4;

  // Compute balcony / cantilevered frame bounds dynamically from schema
  const frameBounds = useMemo(() => {
    if (!balconyRoom || !topFloor) return null;
    const x0 = balconyRoom.bounds.x;
    const x1 = balconyRoom.bounds.x + balconyRoom.bounds.width;
    const z0 = balconyRoom.bounds.z;
    const z1 = balconyRoom.bounds.z + balconyRoom.bounds.depth;
    const floorY = topFloor.elevation;
    const roofY = topFloor.elevation + topFloor.ceilingHeight;
    return { x0, x1, z0, z1, width: x1 - x0, depth: z1 - z0, floorY, roofY };
  }, [balconyRoom, topFloor]);

  // Stepping stone coordinates on front-left lawn
  const steppingStones = useMemo(() => {
    const stones: [number, number][] = [];
    const frontEdge = project.plot.length / 2 - 1.2;
    const startZ = Math.min(frontEdge, (frameBounds?.z1 ?? 5.5) + 0.6);
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 3; col++) {
        stones.push([
          -project.plot.width / 2 + 1.8 + col * 1.15,
          startZ + row * 0.85,
        ]);
      }
    }
    return stones;
  }, [project.plot.width, project.plot.length, frameBounds?.z1]);

  return (
    <group>
      {/* Signature Cantilevered C-Frame, Cedar Soffits, Recessed LEDs & Rooftop Trellis */}
      {frameBounds && showTopDetails && (
        <group>
          {/* Cedar plank soffit beneath upper balcony overhang */}
          <mesh
            position={[
              (frameBounds.x0 + frameBounds.x1) / 2,
              frameBounds.floorY - 0.21,
              (frameBounds.z0 + frameBounds.z1) / 2,
            ]}
            receiveShadow
          >
            <boxGeometry
              args={[frameBounds.width - 0.16, 0.025, frameBounds.depth - 0.08]}
            />
            <meshStandardMaterial
              color={cedarMat.color}
              map={cedarMaps?.map}
              bumpMap={cedarMaps?.bumpMap}
              bumpScale={cedarMat.bumpScale}
              roughness={cedarMat.roughness}
            />
          </mesh>

          {/* Cedar plank soffit beneath top roof canopy (hidden in dollhouse) */}
          {viewMode !== 'dollhouse' && (
            <mesh
              position={[
                (frameBounds.x0 + frameBounds.x1) / 2,
                frameBounds.roofY - 0.015,
                (frameBounds.z0 + frameBounds.z1) / 2,
              ]}
              receiveShadow
            >
              <boxGeometry
                args={[frameBounds.width - 0.16, 0.025, frameBounds.depth - 0.08]}
              />
              <meshStandardMaterial
                color={cedarMat.color}
                map={cedarMaps?.map}
                bumpMap={cedarMaps?.bumpMap}
                bumpScale={cedarMat.bumpScale}
                roughness={cedarMat.roughness}
              />
            </mesh>
          )}

          {/* Crisp white concrete C-frame side wings wrapping balcony + canopy */}
          {viewMode !== 'dollhouse' && (
            <>
              <mesh
                position={[
                  frameBounds.x1 + 0.06,
                  (frameBounds.floorY + frameBounds.roofY) / 2,
                  (frameBounds.z0 + frameBounds.z1) / 2,
                ]}
                castShadow
                receiveShadow
              >
                <boxGeometry
                  args={[
                    0.24,
                    frameBounds.roofY - frameBounds.floorY + 0.28,
                    frameBounds.depth + 0.22,
                  ]}
                />
                <meshStandardMaterial
                  color={whiteMat.color}
                  map={whiteMaps?.map}
                  roughness={whiteMat.roughness}
                />
              </mesh>
              <mesh
                position={[
                  frameBounds.x0 - 0.06,
                  (frameBounds.floorY + frameBounds.roofY) / 2,
                  frameBounds.z0 + 0.35,
                ]}
                castShadow
                receiveShadow
              >
                <boxGeometry
                  args={[
                    0.22,
                    frameBounds.roofY - frameBounds.floorY + 0.28,
                    0.7,
                  ]}
                />
                <meshStandardMaterial
                  color={whiteMat.color}
                  map={whiteMaps?.map}
                  roughness={whiteMat.roughness}
                />
              </mesh>
            </>
          )}

          {/* Frameless glass balustrade top stainless handrail + base shoe */}
          <mesh
            position={[
              (frameBounds.x0 + frameBounds.x1) / 2,
              frameBounds.floorY + 1.06,
              frameBounds.z1 - 0.05,
            ]}
            castShadow
          >
            <boxGeometry args={[frameBounds.width, 0.035, 0.05]} />
            <meshStandardMaterial color="#b4bcc6" metalness={0.85} roughness={0.22} />
          </mesh>
          <mesh
            position={[
              frameBounds.x0 + 0.02,
              frameBounds.floorY + 1.06,
              (frameBounds.z0 + frameBounds.z1) / 2,
            ]}
            castShadow
          >
            <boxGeometry args={[0.05, 0.035, frameBounds.depth]} />
            <meshStandardMaterial color="#b4bcc6" metalness={0.85} roughness={0.22} />
          </mesh>
          <mesh
            position={[
              frameBounds.x1 - 0.02,
              frameBounds.floorY + 1.06,
              (frameBounds.z0 + frameBounds.z1) / 2,
            ]}
            castShadow
          >
            <boxGeometry args={[0.05, 0.035, frameBounds.depth]} />
            <meshStandardMaterial color="#b4bcc6" metalness={0.85} roughness={0.22} />
          </mesh>

          {/* Recessed warm LED soffit downlights (ground overhang + balcony canopy) */}
          {[-3.8, -1.8, 0.2, 2.2, 4.0].map((lx, idx) => (
            <group key={`soffit_led_${idx}`}>
              {/* Ground canopy downlight */}
              <mesh position={[lx, frameBounds.floorY - 0.226, frameBounds.z1 - 0.65]}>
                <cylinderGeometry args={[0.06, 0.06, 0.015, 12]} />
                <meshStandardMaterial
                  color="#fff3d6"
                  emissive="#ffcf87"
                  emissiveIntensity={ledIntensity}
                />
              </mesh>
              {/* Roof canopy downlight */}
              {viewMode !== 'dollhouse' && (
                <mesh position={[lx, frameBounds.roofY - 0.03, frameBounds.z1 - 0.65]}>
                  <cylinderGeometry args={[0.06, 0.06, 0.015, 12]} />
                  <meshStandardMaterial
                    color="#fff3d6"
                    emissive="#ffcf87"
                    emissiveIntensity={ledIntensity}
                  />
                </mesh>
              )}
            </group>
          ))}

          {/* Pooled warm architectural lights along porch & balcony */}
          {isDuskOrNight && (
            <>
              <pointLight
                position={[-2.2, frameBounds.floorY - 0.45, frameBounds.z1 - 0.6]}
                color="#ffd394"
                intensity={3.6}
                distance={7.5}
                decay={1.8}
              />
              <pointLight
                position={[2.4, frameBounds.floorY - 0.45, frameBounds.z1 - 0.6]}
                color="#ffd394"
                intensity={3.6}
                distance={7.5}
                decay={1.8}
              />
              <pointLight
                position={[0, frameBounds.roofY - 0.4, frameBounds.z1 - 0.6]}
                color="#ffd394"
                intensity={3.2}
                distance={8}
                decay={1.8}
              />
            </>
          )}

          {/* Rooftop architectural steel pergola trellis */}
          {viewMode !== 'dollhouse' && (
            <group
              position={[
                frameBounds.x1 - 2.6,
                frameBounds.roofY + 0.68,
                frameBounds.z0 - 1.2,
              ]}
            >
              {/* Frame rails */}
              <mesh position={[0, 0, -1.2]} castShadow>
                <boxGeometry args={[4.6, 0.08, 0.08]} />
                <meshStandardMaterial color="#1b1f26" metalness={0.8} roughness={0.32} />
              </mesh>
              <mesh position={[0, 0, 1.2]} castShadow>
                <boxGeometry args={[4.6, 0.08, 0.08]} />
                <meshStandardMaterial color="#1b1f26" metalness={0.8} roughness={0.32} />
              </mesh>
              {[-2.25, 2.25].map((px, i) => (
                <mesh key={i} position={[px, -0.25, 0]} castShadow>
                  <boxGeometry args={[0.08, 0.55, 2.45]} />
                  <meshStandardMaterial color="#1b1f26" metalness={0.8} roughness={0.32} />
                </mesh>
              ))}
              {[-1.8, -1.2, -0.6, 0, 0.6, 1.2, 1.8].map((lx, i) => (
                <mesh key={i} position={[lx, 0.03, 0]} castShadow>
                  <boxGeometry args={[0.05, 0.06, 2.48]} />
                  <meshStandardMaterial color="#232830" metalness={0.8} roughness={0.35} />
                </mesh>
              ))}
            </group>
          )}
        </group>
      )}

      {/* Ground-level exterior sconces & stepping-stone pavers */}
      {groundFloor && (
        <group>
          {/* Wall sconces flanking entrance / slatted accent wall */}
          {[-0.95, 0.42, 3.6].map((sx, idx) => (
            <group
              key={`sconce_${idx}`}
              position={[sx, groundFloor.elevation + 1.65, 4.64]}
            >
              <mesh castShadow>
                <boxGeometry args={[0.1, 0.22, 0.07]} />
                <meshStandardMaterial color="#1f242c" metalness={0.8} roughness={0.3} />
              </mesh>
              <mesh position={[0, 0, 0.038]}>
                <boxGeometry args={[0.07, 0.16, 0.01]} />
                <meshStandardMaterial
                  color="#ffe4b5"
                  emissive="#ffc978"
                  emissiveIntensity={ledIntensity}
                />
              </mesh>
            </group>
          ))}

          {/* Stepping stone pavers in left front lawn */}
          {steppingStones.map(([sx, sz], idx) => (
            <mesh key={`stone_${idx}`} position={[sx, 0.018, sz]} receiveShadow>
              <boxGeometry args={[0.78, 0.03, 0.56]} />
              <meshStandardMaterial
                color={paverMat.color}
                map={paverMaps?.map}
                roughness={paverMat.roughness}
              />
            </mesh>
          ))}

          {/* Perforated charcoal privacy gate panel on left side yard */}
          <mesh
            position={[-project.plot.width / 2 + 1.25, 1.0, 5.1]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[2.3, 2.0, 0.08]} />
            <meshStandardMaterial color="#22262e" metalness={0.75} roughness={0.38} />
          </mesh>

          {/* Low ornamental border grasses along front terrace edge (no sphere blobs) */}
          {[-4.6, -3.9, -3.2, 2.6, 3.3, 4.0, 4.6].map((bx, idx) => (
            <group key={`shrub_${idx}`} position={[bx, 0, 5.26]}>
              {[
                [0, 0.18, 0, 0.2, 0.36, 0.16, 0.15, '#2b4724'],
                [-0.12, 0.15, 0.08, 0.18, 0.28, 0.15, -0.25, '#35542b'],
                [0.14, 0.16, -0.06, 0.17, 0.3, 0.15, 0.35, '#243c1e'],
              ].map(([ox, oy, oz, w, h, d, ry, col], k) => (
                <mesh
                  key={k}
                  position={[ox as number, oy as number, oz as number]}
                  rotation={[0.12 * (k - 1), ry as number, 0.08 * (k - 1)]}
                  castShadow
                  receiveShadow
                >
                  <boxGeometry args={[w as number, h as number, d as number]} />
                  <meshStandardMaterial color={col as string} roughness={0.94} />
                </mesh>
              ))}
            </group>
          ))}
        </group>
      )}
    </group>
  );
}
