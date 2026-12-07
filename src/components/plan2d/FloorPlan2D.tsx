import { useMemo } from 'react';
import type { GeneratedHouseGeometry } from '@/engine/geometry/types';
import { useProjectStore } from '@/store/useProjectStore';
import { formatArea, formatLength } from '@/utils/units';

interface FloorPlan2DProps {
  geometry: GeneratedHouseGeometry;
}

export function FloorPlan2D({ geometry }: FloorPlan2DProps) {
  const project = useProjectStore((s) => s.project);
  const activeFloorId = useProjectStore((s) => s.activeFloorId);
  const selected = useProjectStore((s) => s.selected);
  const selectEntity = useProjectStore((s) => s.selectEntity);
  const playerFeetPos = useProjectStore((s) => s.walkthrough.playerFeetPos);
  const playerYaw = useProjectStore((s) => s.walkthrough.playerYaw);

  const displayedFloor = useMemo(() => {
    if (activeFloorId !== 'all') {
      return project.floors.find((f) => f.id === activeFloorId) ?? project.floors[0];
    }
    return project.floors[0];
  }, [project.floors, activeFloorId]);

  const floorRooms = useMemo(
    () => project.rooms.filter((r) => r.floorId === displayedFloor.id),
    [project.rooms, displayedFloor.id]
  );

  const floorWallBoxes = useMemo(
    () =>
      geometry.boxes.filter(
        (b) => b.floorId === displayedFloor.id && b.role === 'wall'
      ),
    [geometry.boxes, displayedFloor.id]
  );

  const floorOpenings = useMemo(() => {
    const wallIds = new Set(
      project.walls.filter((w) => w.floorId === displayedFloor.id).map((w) => w.id)
    );
    return project.openings.filter((o) => wallIds.has(o.wallId));
  }, [project.walls, project.openings, displayedFloor.id]);

  const floorFurniture = useMemo(
    () => project.furniture.filter((f) => f.floorId === displayedFloor.id),
    [project.furniture, displayedFloor.id]
  );

  const pad = 1.5;
  const viewMinX = -project.plot.width / 2 - pad;
  const viewMinZ = -project.plot.length / 2 - pad;
  const viewW = project.plot.width + pad * 2;
  const viewH = project.plot.length + pad * 2;

  return (
    <div className="relative flex h-full w-full items-center justify-center bg-[#0d131d] p-4">
      <div className="absolute top-4 left-4 rounded-lg border border-slate-700/70 bg-slate-900/90 px-3 py-2 text-xs text-slate-300 backdrop-blur">
        <div className="font-semibold text-slate-100">
          2D Architectural Plan — {displayedFloor.name}
        </div>
        <div className="mt-0.5 text-slate-400">
          Plot: {formatLength(project.plot.width, project.units, 1)} ×{' '}
          {formatLength(project.plot.length, project.units, 1)} • Elevation:{' '}
          {formatLength(displayedFloor.elevation, project.units)}
        </div>
      </div>

      <svg
        viewBox={`${viewMinX} ${viewMinZ} ${viewW} ${viewH}`}
        className="h-full max-h-[82vh] w-full max-w-[90vw] select-none"
      >
        <defs>
          <pattern id="grid1m" width="1" height="1" patternUnits="userSpaceOnUse">
            <path
              d="M 1 0 L 0 0 0 1"
              fill="none"
              stroke="rgba(148,163,184,0.10)"
              strokeWidth="0.03"
            />
          </pattern>
        </defs>

        {/* Plot boundary & 1m grid */}
        <rect
          x={-project.plot.width / 2}
          y={-project.plot.length / 2}
          width={project.plot.width}
          height={project.plot.length}
          fill="url(#grid1m)"
          stroke="#475569"
          strokeWidth="0.08"
          strokeDasharray="0.25 0.15"
        />

        {/* Room zones */}
        {floorRooms.map((room) => {
          const isSel = selected?.kind === 'room' && selected.id === room.id;
          const area = room.bounds.width * room.bounds.depth;
          return (
            <g
              key={room.id}
              onClick={() => selectEntity({ kind: 'room', id: room.id })}
              className="cursor-pointer"
            >
              <rect
                x={room.bounds.x}
                y={room.bounds.z}
                width={room.bounds.width}
                height={room.bounds.depth}
                fill={
                  isSel
                    ? 'rgba(56, 189, 248, 0.18)'
                    : room.category === 'balcony'
                    ? 'rgba(203, 213, 225, 0.12)'
                    : 'rgba(30, 41, 59, 0.72)'
                }
                stroke={isSel ? '#38bdf8' : 'rgba(148,163,184,0.22)'}
                strokeWidth={isSel ? '0.06' : '0.03'}
              />
              <text
                x={room.bounds.x + room.bounds.width / 2}
                y={room.bounds.z + room.bounds.depth / 2 - 0.15}
                textAnchor="middle"
                fill="#e2e8f0"
                fontSize="0.34"
                fontWeight="600"
              >
                {room.name}
              </text>
              <text
                x={room.bounds.x + room.bounds.width / 2}
                y={room.bounds.z + room.bounds.depth / 2 + 0.25}
                textAnchor="middle"
                fill="#94a3b8"
                fontSize="0.24"
              >
                {formatLength(room.bounds.width, project.units, 1)} ×{' '}
                {formatLength(room.bounds.depth, project.units, 1)} ({formatArea(area, project.units)})
              </text>
            </g>
          );
        })}

        {/* Staircase footprint */}
        {project.stairs.map((stair) => {
          const isSel = selected?.kind === 'stair' && selected.id === stair.id;
          const dirLen = Math.hypot(stair.direction[0], stair.direction[1]) || 1;
          const ux = stair.direction[0] / dirLen;
          const uz = stair.direction[1] / dirLen;
          const angleDeg = (Math.atan2(uz, ux) * 180) / Math.PI;
          const stepRun = stair.totalRun / stair.stepCount;

          return (
            <g
              key={stair.id}
              transform={`translate(${stair.start[0]}, ${stair.start[1]}) rotate(${angleDeg})`}
              onClick={() => selectEntity({ kind: 'stair', id: stair.id })}
              className="cursor-pointer"
            >
              <rect
                x={0}
                y={-stair.width / 2}
                width={stair.totalRun}
                height={stair.width}
                fill="rgba(217, 154, 91, 0.2)"
                stroke={isSel ? '#38bdf8' : '#d99a5b'}
                strokeWidth="0.05"
              />
              {Array.from({ length: stair.stepCount }).map((_, idx) => (
                <line
                  key={idx}
                  x1={idx * stepRun}
                  y1={-stair.width / 2}
                  x2={idx * stepRun}
                  y2={stair.width / 2}
                  stroke="rgba(226,232,240,0.45)"
                  strokeWidth="0.025"
                />
              ))}
              <line
                x1={0.25}
                y1={0}
                x2={stair.totalRun - 0.25}
                y2={0}
                stroke="#fbbf24"
                strokeWidth="0.05"
              />
            </g>
          );
        })}

        {/* Furniture footprints */}
        {floorFurniture.map((item) => {
          const isSel = selected?.kind === 'furniture' && selected.id === item.id;
          const angleDeg = (-item.rotationY * 180) / Math.PI;
          return (
            <g
              key={item.id}
              transform={`translate(${item.position[0]}, ${item.position[2]}) rotate(${angleDeg})`}
              onClick={() => selectEntity({ kind: 'furniture', id: item.id })}
              className="cursor-pointer"
            >
              <rect
                x={-item.dimensions[0] / 2}
                y={-item.dimensions[2] / 2}
                width={item.dimensions[0]}
                height={item.dimensions[2]}
                rx="0.04"
                fill={isSel ? 'rgba(56,189,248,0.35)' : 'rgba(148,163,184,0.2)'}
                stroke={isSel ? '#38bdf8' : '#64748b'}
                strokeWidth="0.035"
              />
            </g>
          );
        })}

        {/* Segmented Walls */}
        {floorWallBoxes.map((wb) => {
          const isSel = selected?.kind === 'wall' && selected.id === wb.entityId;
          const angleDeg = (-wb.rotationY * 180) / Math.PI;
          return (
            <rect
              key={wb.id}
              x={-wb.size[0] / 2}
              y={-wb.size[2] / 2}
              width={wb.size[0]}
              height={wb.size[2]}
              transform={`translate(${wb.center[0]}, ${wb.center[2]}) rotate(${angleDeg})`}
              fill={isSel ? '#38bdf8' : '#e2e8f0'}
              onClick={() => selectEntity({ kind: 'wall', id: wb.entityId })}
              className="cursor-pointer"
            />
          );
        })}

        {/* Door & Window symbols */}
        {floorOpenings.map((op) => {
          const wall = project.walls.find((w) => w.id === op.wallId);
          if (!wall) return null;
          const dx = wall.end[0] - wall.start[0];
          const dz = wall.end[1] - wall.start[1];
          const len = Math.hypot(dx, dz) || 1;
          const ux = dx / len;
          const uz = dz / len;
          const cx = wall.start[0] + ux * op.offset;
          const cz = wall.start[1] + uz * op.offset;
          const angleDeg = (Math.atan2(uz, ux) * 180) / Math.PI;
          const isSel = selected?.kind === 'opening' && selected.id === op.id;

          return (
            <g
              key={op.id}
              transform={`translate(${cx}, ${cz}) rotate(${angleDeg})`}
              onClick={() => selectEntity({ kind: 'opening', id: op.id })}
              className="cursor-pointer"
            >
              {op.kind === 'window' && (
                <rect
                  x={-op.width / 2}
                  y={-0.06}
                  width={op.width}
                  height={0.12}
                  fill={isSel ? '#38bdf8' : '#38bdf8'}
                  fillOpacity={0.55}
                />
              )}
              {op.kind === 'door' && (
                <>
                  <line
                    x1={-op.width / 2}
                    y1={0}
                    x2={-op.width / 2}
                    y2={op.isOpen ? -op.width * 0.85 : 0}
                    stroke={isSel ? '#38bdf8' : '#fbbf24'}
                    strokeWidth="0.06"
                  />
                  {!op.isOpen && (
                    <line
                      x1={-op.width / 2}
                      y1={0}
                      x2={op.width / 2}
                      y2={0}
                      stroke={isSel ? '#38bdf8' : '#fbbf24'}
                      strokeWidth="0.08"
                    />
                  )}
                  <path
                    d={`M ${-op.width / 2} ${-op.width * 0.85} A ${op.width * 0.85} ${op.width * 0.85} 0 0 1 ${op.width / 2} 0`}
                    fill="none"
                    stroke="rgba(251,191,36,0.45)"
                    strokeWidth="0.03"
                    strokeDasharray="0.08 0.06"
                  />
                </>
              )}
            </g>
          );
        })}

        {/* Player marker */}
        <g
          transform={`translate(${playerFeetPos[0]}, ${playerFeetPos[2]}) rotate(${
            (-playerYaw * 180) / Math.PI
          })`}
        >
          <circle cx={0} cy={0} r={0.26} fill="#22d3ee" stroke="#083344" strokeWidth="0.05" />
          <polygon points="0,-0.52 -0.16,-0.22 0.16,-0.22" fill="#22d3ee" />
        </g>
      </svg>
    </div>
  );
}
