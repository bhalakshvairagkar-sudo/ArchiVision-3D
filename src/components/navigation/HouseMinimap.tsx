import { useMemo } from 'react';
import type { GeneratedHouseGeometry } from '@/engine/geometry/types';
import { useProjectStore } from '@/store/useProjectStore';

interface HouseMinimapProps {
  geometry: GeneratedHouseGeometry;
}

export function HouseMinimap({ geometry }: HouseMinimapProps) {
  const project = useProjectStore((s) => s.project);
  const walkthrough = useProjectStore((s) => s.walkthrough);
  const nav = useProjectStore((s) => s.navigation);
  const setMinimapFloorId = useProjectStore((s) => s.setMinimapFloorId);
  const selectNavigationRoom = useProjectStore((s) => s.selectNavigationRoom);

  const displayedFloor = useMemo(() => {
    const id = nav.minimapFloorId ?? walkthrough.currentFloorId;
    return project.floors.find((f) => f.id === id) ?? project.floors[0];
  }, [project.floors, nav.minimapFloorId, walkthrough.currentFloorId]);

  const floorRooms = useMemo(
    () => project.rooms.filter((r) => r.floorId === displayedFloor.id),
    [project.rooms, displayedFloor.id]
  );

  const floorWalls = useMemo(
    () =>
      geometry.boxes.filter(
        (b) => b.floorId === displayedFloor.id && b.role === 'wall'
      ),
    [geometry.boxes, displayedFloor.id]
  );

  const floorOpenings = useMemo(() => {
    const wallIds = new Set(
      project.walls
        .filter((w) => w.floorId === displayedFloor.id)
        .map((w) => w.id)
    );
    return project.openings.filter(
      (o) => wallIds.has(o.wallId) && o.kind !== 'window'
    );
  }, [project.walls, project.openings, displayedFloor.id]);

  const routeSegmentsOnFloor = useMemo(() => {
    if (nav.waypoints.length === 0) return '';
    const allPts = [
      { position: walkthrough.playerFeetPos, floorId: walkthrough.currentFloorId },
      ...nav.waypoints,
    ].filter((wp) => wp.floorId === displayedFloor.id);

    if (allPts.length < 2) return '';
    return allPts.map((p) => `${p.position[0]},${p.position[2]}`).join(' ');
  }, [nav.waypoints, walkthrough.playerFeetPos, walkthrough.currentFloorId, displayedFloor.id]);

  const destWaypoint = nav.waypoints.find((w) => w.kind === 'destination');
  const pad = 1.2;
  const vbX = -project.plot.width / 2 - pad;
  const vbZ = -project.plot.length / 2 - pad;
  const vbW = project.plot.width + pad * 2;
  const vbH = project.plot.length + pad * 2;

  const playerOnDisplayedFloor =
    walkthrough.currentFloorId === displayedFloor.id;

  return (
    <div className="pointer-events-auto w-56 overflow-hidden rounded-xl border border-slate-700/80 bg-slate-950/90 p-2 text-[11px] text-slate-200 shadow-2xl backdrop-blur">
      <div className="mb-1.5 flex items-center justify-between gap-1">
        <span className="font-semibold text-slate-200">Minimap</span>
        <div className="flex gap-0.5 rounded bg-slate-900 p-0.5">
          {project.floors.map((f) => (
            <button
              key={f.id}
              onClick={() => setMinimapFloorId(f.id)}
              className={`rounded px-1.5 py-0.5 text-[9px] font-medium ${
                displayedFloor.id === f.id
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              L{f.levelIndex}
            </button>
          ))}
        </div>
      </div>

      <svg
        viewBox={`${vbX} ${vbZ} ${vbW} ${vbH}`}
        className="h-44 w-full rounded-lg bg-slate-900/90"
      >
        {/* Plot perimeter */}
        <rect
          x={-project.plot.width / 2}
          y={-project.plot.length / 2}
          width={project.plot.width}
          height={project.plot.length}
          fill="none"
          stroke="rgba(100,116,139,0.4)"
          strokeWidth="0.1"
          strokeDasharray="0.3 0.2"
        />

        {/* Room footprints */}
        {floorRooms.map((room) => {
          const isDest = nav.selectedRoomId === room.id;
          const isUnreach = isDest && nav.status === 'route-unavailable';
          return (
            <g
              key={room.id}
              onClick={() => selectNavigationRoom(room.id)}
              className="cursor-pointer"
            >
              <rect
                x={room.bounds.x}
                y={room.bounds.z}
                width={room.bounds.width}
                height={room.bounds.depth}
                fill={
                  isUnreach
                    ? 'rgba(244,63,94,0.28)'
                    : isDest
                    ? 'rgba(56,189,248,0.26)'
                    : 'rgba(30,41,59,0.85)'
                }
                stroke={
                  isUnreach
                    ? '#f43f5e'
                    : isDest
                    ? '#38bdf8'
                    : 'rgba(148,163,184,0.2)'
                }
                strokeWidth={isDest ? '0.1' : '0.04'}
              />
              <text
                x={room.bounds.x + room.bounds.width / 2}
                y={room.bounds.z + room.bounds.depth / 2 + 0.12}
                textAnchor="middle"
                fill="#cbd5e1"
                fontSize="0.52"
                fontWeight="600"
              >
                {room.name.split(' ')[0]}
              </text>
            </g>
          );
        })}

        {/* Stairs indicator */}
        {project.stairs.map((stair) => {
          const dirLen = Math.hypot(stair.direction[0], stair.direction[1]) || 1;
          const angleDeg =
            (Math.atan2(stair.direction[1] / dirLen, stair.direction[0] / dirLen) *
              180) /
            Math.PI;
          return (
            <rect
              key={stair.id}
              x={0}
              y={-stair.width / 2}
              width={stair.totalRun}
              height={stair.width}
              transform={`translate(${stair.start[0]}, ${stair.start[1]}) rotate(${angleDeg})`}
              fill="rgba(251,191,36,0.28)"
              stroke="#fbbf24"
              strokeWidth="0.06"
            />
          );
        })}

        {/* Walls */}
        {floorWalls.map((wb) => (
          <rect
            key={wb.id}
            x={-wb.size[0] / 2}
            y={-wb.size[2] / 2}
            width={wb.size[0]}
            height={wb.size[2]}
            transform={`translate(${wb.center[0]}, ${wb.center[2]}) rotate(${
              (-wb.rotationY * 180) / Math.PI
            })`}
            fill="#e2e8f0"
          />
        ))}

        {/* Doorway connections */}
        {floorOpenings.map((op) => {
          const wall = project.walls.find((w) => w.id === op.wallId);
          if (!wall) return null;
          const dx = wall.end[0] - wall.start[0];
          const dz = wall.end[1] - wall.start[1];
          const len = Math.hypot(dx, dz) || 1;
          const cx = wall.start[0] + (dx / len) * op.offset;
          const cz = wall.start[1] + (dz / len) * op.offset;
          return (
            <circle
              key={op.id}
              cx={cx}
              cy={cz}
              r={0.22}
              fill={op.kind === 'archway' || op.isOpen ? '#34d399' : '#f43f5e'}
            />
          );
        })}

        {/* Navigation Path */}
        {routeSegmentsOnFloor && (
          <polyline
            points={routeSegmentsOnFloor}
            fill="none"
            stroke="#22d3ee"
            strokeWidth="0.22"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="0.4 0.22"
          />
        )}

        {/* Destination pin */}
        {destWaypoint && destWaypoint.floorId === displayedFloor.id && (
          <circle
            cx={destWaypoint.position[0]}
            cy={destWaypoint.position[2]}
            r={0.34}
            fill="#38bdf8"
            stroke="#ffffff"
            strokeWidth="0.09"
          />
        )}

        {/* Live Player Position & Heading */}
        <g
          transform={`translate(${walkthrough.playerFeetPos[0]}, ${
            walkthrough.playerFeetPos[2]
          }) rotate(${(-walkthrough.playerYaw * 180) / Math.PI})`}
          opacity={playerOnDisplayedFloor ? 1 : 0.4}
        >
          <polygon points="0,-0.95 -0.45,-0.25 0.45,-0.25" fill="rgba(52,211,153,0.45)" />
          <circle
            cx={0}
            cy={0}
            r={0.34}
            fill="#34d399"
            stroke="#064e3b"
            strokeWidth="0.08"
          />
        </g>
      </svg>
    </div>
  );
}
