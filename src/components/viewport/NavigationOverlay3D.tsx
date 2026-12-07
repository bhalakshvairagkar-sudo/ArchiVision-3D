import { Line } from '@react-three/drei';
import { useMemo } from 'react';
import { useProjectStore } from '@/store/useProjectStore';

export function NavigationOverlay3D() {
  const project = useProjectStore((s) => s.project);
  const viewMode = useProjectStore((s) => s.viewMode);
  const activeFloorId = useProjectStore((s) => s.activeFloorId);
  const walkthrough = useProjectStore((s) => s.walkthrough);
  const nav = useProjectStore((s) => s.navigation);

  const floorMap = useMemo(
    () => new Map(project.floors.map((f) => [f.id, f])),
    [project.floors]
  );

  const activeLevelIndex = useMemo(() => {
    if (viewMode === 'walkthrough' || activeFloorId === 'all') return Infinity;
    return floorMap.get(activeFloorId)?.levelIndex ?? Infinity;
  }, [viewMode, activeFloorId, floorMap]);

  const currentRoom = useMemo(() => {
    if (viewMode !== 'walkthrough') return undefined;
    return project.rooms.find(
      (r) =>
        r.floorId === walkthrough.currentFloorId &&
        walkthrough.playerFeetPos[0] >= r.bounds.x &&
        walkthrough.playerFeetPos[0] <= r.bounds.x + r.bounds.width &&
        walkthrough.playerFeetPos[2] >= r.bounds.z &&
        walkthrough.playerFeetPos[2] <= r.bounds.z + r.bounds.depth
    );
  }, [viewMode, project.rooms, walkthrough.currentFloorId, walkthrough.playerFeetPos]);

  const selectedRoom = useMemo(
    () => project.rooms.find((r) => r.id === nav.selectedRoomId),
    [project.rooms, nav.selectedRoomId]
  );

  const routePoints = useMemo(() => {
    if (nav.waypoints.length === 0) return null;
    const pts: [number, number, number][] = [
      [
        walkthrough.playerFeetPos[0],
        walkthrough.playerFeetPos[1] + 0.08,
        walkthrough.playerFeetPos[2],
      ],
      ...nav.waypoints.map(
        (wp) =>
          [wp.position[0], wp.position[1] + 0.08, wp.position[2]] as [
            number,
            number,
            number
          ]
      ),
    ];
    return pts;
  }, [nav.waypoints, walkthrough.playerFeetPos]);

  const isUnavailable = nav.status === 'route-unavailable';
  const showSelectedRoom =
    selectedRoom &&
    (nav.status !== 'idle' || viewMode === 'walkthrough') &&
    (floorMap.get(selectedRoom.floorId)?.levelIndex ?? 0) <= activeLevelIndex;

  return (
    <group>
      {/* Current room subtle floor tint in walkthrough */}
      {currentRoom && currentRoom.id !== selectedRoom?.id && (
        <mesh
          position={[
            currentRoom.bounds.x + currentRoom.bounds.width / 2,
            (floorMap.get(currentRoom.floorId)?.elevation ?? 0) + 0.014,
            currentRoom.bounds.z + currentRoom.bounds.depth / 2,
          ]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <planeGeometry
            args={[
              Math.max(0.2, currentRoom.bounds.width - 0.16),
              Math.max(0.2, currentRoom.bounds.depth - 0.16),
            ]}
          />
          <meshBasicMaterial
            color="#34d399"
            transparent
            opacity={0.11}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Selected destination room highlight (sky-blue or rose if unreachable) */}
      {showSelectedRoom && selectedRoom && (
        <group>
          <mesh
            position={[
              selectedRoom.bounds.x + selectedRoom.bounds.width / 2,
              (floorMap.get(selectedRoom.floorId)?.elevation ?? 0) + 0.018,
              selectedRoom.bounds.z + selectedRoom.bounds.depth / 2,
            ]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <planeGeometry
              args={[
                Math.max(0.2, selectedRoom.bounds.width - 0.14),
                Math.max(0.2, selectedRoom.bounds.depth - 0.14),
              ]}
            />
            <meshBasicMaterial
              color={isUnavailable ? '#fb7185' : '#38bdf8'}
              transparent
              opacity={isUnavailable ? 0.22 : 0.18}
              depthWrite={false}
            />
          </mesh>
          <Line
            points={[
              [
                selectedRoom.bounds.x + 0.08,
                (floorMap.get(selectedRoom.floorId)?.elevation ?? 0) + 0.03,
                selectedRoom.bounds.z + 0.08,
              ],
              [
                selectedRoom.bounds.x + selectedRoom.bounds.width - 0.08,
                (floorMap.get(selectedRoom.floorId)?.elevation ?? 0) + 0.03,
                selectedRoom.bounds.z + 0.08,
              ],
              [
                selectedRoom.bounds.x + selectedRoom.bounds.width - 0.08,
                (floorMap.get(selectedRoom.floorId)?.elevation ?? 0) + 0.03,
                selectedRoom.bounds.z + selectedRoom.bounds.depth - 0.08,
              ],
              [
                selectedRoom.bounds.x + 0.08,
                (floorMap.get(selectedRoom.floorId)?.elevation ?? 0) + 0.03,
                selectedRoom.bounds.z + selectedRoom.bounds.depth - 0.08,
              ],
              [
                selectedRoom.bounds.x + 0.08,
                (floorMap.get(selectedRoom.floorId)?.elevation ?? 0) + 0.03,
                selectedRoom.bounds.z + 0.08,
              ],
            ]}
            color={isUnavailable ? '#f43f5e' : '#38bdf8'}
            lineWidth={2.5}
          />
        </group>
      )}

      {/* Calculated Navigation Path Ribbon */}
      {routePoints && routePoints.length >= 2 && (
        <group>
          <Line
            points={routePoints}
            color={nav.status === 'navigating' ? '#34d399' : '#22d3ee'}
            lineWidth={3}
          />
          {nav.waypoints.map((wp, idx) => {
            const isDest = wp.kind === 'destination';
            const isPassed =
              nav.status === 'navigating' && idx < nav.currentWaypointIndex;
            if (isPassed) return null;
            return (
              <mesh
                key={`nav_wp_${idx}`}
                position={[wp.position[0], wp.position[1] + (isDest ? 0.25 : 0.08), wp.position[2]]}
              >
                <sphereGeometry args={[isDest ? 0.14 : 0.06, 12, 12]} />
                <meshBasicMaterial
                  color={isDest ? '#34d399' : '#38bdf8'}
                  transparent
                  opacity={isDest ? 0.9 : 0.75}
                />
              </mesh>
            );
          })}
        </group>
      )}
    </group>
  );
}
