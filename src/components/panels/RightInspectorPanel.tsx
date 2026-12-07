import {
  AlertTriangle,
  Copy,
  DoorOpen,
  Plus,
  RotateCcw,
  RotateCw,
  Trash2,
} from 'lucide-react';
import { MATERIAL_LIST } from '@/engine/materials/catalog';
import { checkFurniturePlacement } from '@/engine/placement/furniturePlacement';
import type { MaterialId } from '@/engine/schema/types';
import { wallLength } from '@/engine/schema/validate';
import { useProjectStore } from '@/store/useProjectStore';
import { formatArea, formatLength } from '@/utils/units';

export function RightInspectorPanel() {
  const project = useProjectStore((s) => s.project);
  const selected = useProjectStore((s) => s.selected);
  const snapGridSize = useProjectStore((s) => s.snapGridSize);
  const setUnits = useProjectStore((s) => s.setUnits);
  const toggleOpeningOpen = useProjectStore((s) => s.toggleOpeningOpen);
  const toggleRoomLight = useProjectStore((s) => s.toggleRoomLight);
  const updateRoomLighting = useProjectStore((s) => s.updateRoomLighting);
  const toggleFixture = useProjectStore((s) => s.toggleFixture);
  const toggleFurnitureActive = useProjectStore((s) => s.toggleFurnitureActive);
  const updateWallMaterial = useProjectStore((s) => s.updateWallMaterial);
  const updateRoomFloorMaterial = useProjectStore((s) => s.updateRoomFloorMaterial);
  const updateRoomName = useProjectStore((s) => s.updateRoomName);
  const updateRoomWallsMaterial = useProjectStore((s) => s.updateRoomWallsMaterial);
  const updateRoomDimensions = useProjectStore((s) => s.updateRoomDimensions);
  const addOpeningToWall = useProjectStore((s) => s.addOpeningToWall);
  const updateOpeningProps = useProjectStore((s) => s.updateOpeningProps);
  const deleteOpening = useProjectStore((s) => s.deleteOpening);
  const updateFloorCeilingHeight = useProjectStore((s) => s.updateFloorCeilingHeight);
  const duplicateFurniture = useProjectStore((s) => s.duplicateFurniture);
  const deleteFurniture = useProjectStore((s) => s.deleteFurniture);
  const updateFurniturePosition = useProjectStore((s) => s.updateFurniturePosition);
  const updateFurnitureRotation = useProjectStore((s) => s.updateFurnitureRotation);
  const updateFurnitureDimensions = useProjectStore((s) => s.updateFurnitureDimensions);
  const updateFurnitureMaterial = useProjectStore((s) => s.updateFurnitureMaterial);
  const updateFurnitureSecondaryMaterial = useProjectStore(
    (s) => s.updateFurnitureSecondaryMaterial
  );
  const updatePlotDimensions = useProjectStore((s) => s.updatePlotDimensions);
  const resetProject = useProjectStore((s) => s.resetProject);

  const renderContent = () => {
    if (!selected || selected.kind === 'project') {
      return (
        <div className="space-y-4">
          <SectionHeader title="Project Properties" subtitle={project.name} />
          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Display Units</span>
              <div className="flex overflow-hidden rounded border border-slate-700">
                <button
                  onClick={() => setUnits('m')}
                  className={`px-2.5 py-1 ${
                    project.units === 'm'
                      ? 'bg-sky-500 text-slate-950 font-semibold'
                      : 'bg-slate-900 text-slate-300'
                  }`}
                >
                  Metres
                </button>
                <button
                  onClick={() => setUnits('ft')}
                  className={`px-2.5 py-1 ${
                    project.units === 'ft'
                      ? 'bg-sky-500 text-slate-950 font-semibold'
                      : 'bg-slate-900 text-slate-300'
                  }`}
                >
                  Feet/In
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <label className="block">
                <span className="text-[11px] text-slate-400">Plot Width (m)</span>
                <input
                  type="number"
                  min={12}
                  max={40}
                  step={0.5}
                  value={project.plot.width}
                  onChange={(e) =>
                    updatePlotDimensions(Number(e.target.value), project.plot.length)
                  }
                  className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-100"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-slate-400">Plot Length (m)</span>
                <input
                  type="number"
                  min={12}
                  max={40}
                  step={0.5}
                  value={project.plot.length}
                  onChange={(e) =>
                    updatePlotDimensions(project.plot.width, Number(e.target.value))
                  }
                  className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-100"
                />
              </label>
            </div>

            <InfoRow
              label="Plot Area"
              value={formatArea(project.plot.width * project.plot.length, project.units)}
            />
            <InfoRow label="Storeys" value={`${project.floors.length}`} />
            <InfoRow label="Rooms" value={`${project.rooms.length}`} />
            <InfoRow label="Coordinate System" value="X: Width, Y: Height, Z: Depth" />
          </div>
        </div>
      );
    }

    if (selected.kind === 'room') {
      const room = project.rooms.find((r) => r.id === selected.id);
      if (!room) return null;
      const area = room.bounds.width * room.bounds.depth;
      return (
        <div className="space-y-4">
          <SectionHeader title="Room Inspector" subtitle={room.name} />
          <div className="space-y-2 text-xs">
            <label className="block">
              <span className="text-[11px] text-slate-400">Room Name</span>
              <input
                type="text"
                value={room.name}
                onChange={(e) => updateRoomName(room.id, e.target.value)}
                className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-100"
              />
            </label>
            <InfoRow label="Category" value={room.category} />
            <InfoRow
              label="Width"
              value={formatLength(room.bounds.width, project.units)}
            />
            <InfoRow
              label="Depth"
              value={formatLength(room.bounds.depth, project.units)}
            />
            <InfoRow label="Area" value={formatArea(area, project.units)} />

            <div className="grid grid-cols-2 gap-2 pt-1">
              <label className="block">
                <span className="text-[11px] text-slate-400">Width (m)</span>
                <input
                  type="number"
                  step={0.1}
                  min={1.5}
                  max={20}
                  value={Number(room.bounds.width.toFixed(2))}
                  onChange={(e) =>
                    updateRoomDimensions(
                      room.id,
                      Number(e.target.value) || room.bounds.width,
                      room.bounds.depth
                    )
                  }
                  className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-100"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-slate-400">Depth (m)</span>
                <input
                  type="number"
                  step={0.1}
                  min={1.5}
                  max={20}
                  value={Number(room.bounds.depth.toFixed(2))}
                  onChange={(e) =>
                    updateRoomDimensions(
                      room.id,
                      room.bounds.width,
                      Number(e.target.value) || room.bounds.depth
                    )
                  }
                  className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-100"
                />
              </label>
            </div>

            <div className="pt-2">
              <div className="mb-1 text-[11px] text-slate-400">Floor Finish</div>
              <MaterialSelect
                value={room.floorMaterial}
                onChange={(m) => updateRoomFloorMaterial(room.id, m)}
              />
            </div>

            <div className="pt-1">
              <div className="mb-1 text-[11px] text-slate-400">
                Apply Interior Wall Finish
              </div>
              <MaterialSelect
                value="plaster-cream"
                onChange={(m) => updateRoomWallsMaterial(room.id, m, false)}
              />
            </div>

            <button
              onClick={() => toggleRoomLight(room.id)}
              className={`mt-2 w-full rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                room.lightOn
                  ? 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-500/40'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              Ceiling Light: {room.lightOn ? 'ON (Click to Turn Off)' : 'OFF (Click to Turn On)'}
            </button>

            <label className="block pt-1">
              <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                <span>Light Intensity</span>
                <span>{(room.lightIntensity ?? 1.1).toFixed(1)}×</span>
              </div>
              <input
                type="range"
                min={0.2}
                max={2.4}
                step={0.1}
                value={room.lightIntensity ?? 1.1}
                onChange={(e) =>
                  updateRoomLighting(room.id, {
                    lightIntensity: Number(e.target.value),
                  })
                }
                className="w-full accent-amber-400"
              />
            </label>
          </div>
        </div>
      );
    }

    if (selected.kind === 'wall') {
      const wall = project.walls.find((w) => w.id === selected.id);
      if (!wall) return null;
      return (
        <div className="space-y-4">
          <SectionHeader title="Wall Inspector" subtitle={wall.name} />
          <div className="space-y-2 text-xs">
            <InfoRow label="Type" value={wall.isExterior ? 'Exterior' : 'Interior Partition'} />
            <InfoRow label="Length" value={formatLength(wallLength(wall), project.units)} />
            <InfoRow label="Height" value={formatLength(wall.height, project.units)} />
            <InfoRow label="Thickness" value={formatLength(wall.thickness, project.units)} />
            <div className="pt-2">
              <div className="mb-1 text-[11px] text-slate-400">Wall Material</div>
              <MaterialSelect
                value={wall.material}
                onChange={(m) => updateWallMaterial(wall.id, m)}
              />
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                onClick={() => addOpeningToWall(wall.id, 'door')}
                className="flex items-center justify-center gap-1 rounded-md bg-slate-800 px-2 py-1.5 font-medium text-emerald-300 hover:bg-slate-700"
              >
                <DoorOpen className="h-3.5 w-3.5" />
                Add Door
              </button>
              <button
                onClick={() => addOpeningToWall(wall.id, 'window')}
                className="flex items-center justify-center gap-1 rounded-md bg-slate-800 px-2 py-1.5 font-medium text-sky-300 hover:bg-slate-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Window
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (selected.kind === 'opening') {
      const op = project.openings.find((o) => o.id === selected.id);
      if (!op) return null;
      const parentWall = project.walls.find((w) => w.id === op.wallId);
      const maxLen = parentWall ? wallLength(parentWall) : 10;
      return (
        <div className="space-y-4">
          <SectionHeader title="Opening Inspector" subtitle={op.name} />
          <div className="space-y-2 text-xs">
            <InfoRow label="Kind" value={op.kind} />
            <InfoRow label="Width" value={formatLength(op.width, project.units)} />
            <InfoRow label="Height" value={formatLength(op.height, project.units)} />
            <InfoRow label="Sill Height" value={formatLength(op.sillHeight, project.units)} />

            <div className="grid grid-cols-2 gap-2 pt-1">
              <label className="block">
                <span className="text-[11px] text-slate-400">Offset (m)</span>
                <input
                  type="number"
                  step={0.1}
                  min={op.width / 2 + 0.1}
                  max={Math.max(op.width / 2 + 0.1, maxLen - op.width / 2 - 0.1)}
                  value={Number(op.offset.toFixed(2))}
                  onChange={(e) =>
                    updateOpeningProps(op.id, { offset: Number(e.target.value) })
                  }
                  className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-100"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-slate-400">Width (m)</span>
                <input
                  type="number"
                  step={0.05}
                  min={0.5}
                  max={Math.max(0.6, maxLen - 0.2)}
                  value={Number(op.width.toFixed(2))}
                  onChange={(e) =>
                    updateOpeningProps(op.id, { width: Number(e.target.value) })
                  }
                  className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-100"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-slate-400">Height (m)</span>
                <input
                  type="number"
                  step={0.05}
                  min={0.5}
                  max={2.8}
                  value={Number(op.height.toFixed(2))}
                  onChange={(e) =>
                    updateOpeningProps(op.id, { height: Number(e.target.value) })
                  }
                  className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-100"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-slate-400">Sill (m)</span>
                <input
                  type="number"
                  step={0.05}
                  min={0}
                  max={2.0}
                  value={Number(op.sillHeight.toFixed(2))}
                  onChange={(e) =>
                    updateOpeningProps(op.id, { sillHeight: Number(e.target.value) })
                  }
                  className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-100"
                />
              </label>
            </div>

            {op.kind !== 'archway' && (
              <button
                onClick={() => toggleOpeningOpen(op.id)}
                className={`mt-2 w-full rounded-md px-3 py-2 text-xs font-semibold transition-colors ${
                  op.isOpen
                    ? 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-500/40'
                    : 'bg-rose-500/20 text-rose-200 ring-1 ring-rose-500/40'
                }`}
              >
                State: {op.isOpen ? 'OPEN (Passable)' : 'CLOSED (Blocks Collision)'}
              </button>
            )}

            <button
              onClick={() => deleteOpening(op.id)}
              className="mt-1 flex w-full items-center justify-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Opening
            </button>
          </div>
        </div>
      );
    }

    if (selected.kind === 'furniture') {
      const item = project.furniture.find((f) => f.id === selected.id);
      if (!item) return null;
      const rotDeg = Math.round((item.rotationY * 180) / Math.PI);
      const warnings = checkFurniturePlacement(item, project);
      const containingRoom = project.rooms.find((r) => r.id === item.roomId);

      return (
        <div className="space-y-3.5">
          <SectionHeader title="Furniture Inspector" subtitle={item.name} />
          <div className="space-y-2 text-xs">
            <InfoRow label="Room" value={containingRoom?.name ?? 'Unknown'} />
            <InfoRow
              label="Grid Snap"
              value={snapGridSize > 0 ? `${snapGridSize} m (Drag in 3D)` : 'Free'}
            />

            {warnings.length > 0 && (
              <div className="space-y-1 rounded-lg border border-amber-500/40 bg-amber-500/10 p-2 text-[11px] text-amber-200">
                {warnings.map((w) => (
                  <div key={w.code} className="flex items-start gap-1.5">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                    <span>{w.message}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 pt-1">
              <label className="block">
                <span className="text-[11px] text-slate-400">Pos X (m)</span>
                <input
                  type="number"
                  step={snapGridSize > 0 ? snapGridSize : 0.1}
                  value={Number(item.position[0].toFixed(2))}
                  onChange={(e) =>
                    updateFurniturePosition(item.id, [
                      Number(e.target.value),
                      item.position[1],
                      item.position[2],
                    ])
                  }
                  className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-100"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-slate-400">Pos Z (m)</span>
                <input
                  type="number"
                  step={snapGridSize > 0 ? snapGridSize : 0.1}
                  value={Number(item.position[2].toFixed(2))}
                  onChange={(e) =>
                    updateFurniturePosition(item.id, [
                      item.position[0],
                      item.position[1],
                      Number(e.target.value),
                    ])
                  }
                  className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-100"
                />
              </label>
            </div>

            <div className="pt-1">
              <div className="mb-1 flex items-center justify-between text-[11px] text-slate-400">
                <span>Rotation ({rotDeg}°)</span>
                <button
                  onClick={() =>
                    updateFurnitureRotation(
                      item.id,
                      item.rotationY + Math.PI / 2
                    )
                  }
                  className="flex items-center gap-1 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-sky-300 hover:bg-slate-700"
                >
                  <RotateCw className="h-3 w-3" />
                  +90°
                </button>
              </div>
              <input
                type="range"
                min={-180}
                max={180}
                step={15}
                value={((rotDeg + 180) % 360) - 180}
                onChange={(e) =>
                  updateFurnitureRotation(
                    item.id,
                    (Number(e.target.value) * Math.PI) / 180
                  )
                }
                className="w-full accent-sky-400"
              />
            </div>

            <div className="grid grid-cols-3 gap-1.5 pt-1">
              <label className="block">
                <span className="text-[10px] text-slate-400">W (m)</span>
                <input
                  type="number"
                  step={0.05}
                  min={0.2}
                  max={6.0}
                  value={Number(item.dimensions[0].toFixed(2))}
                  onChange={(e) =>
                    updateFurnitureDimensions(item.id, [
                      Number(e.target.value) || item.dimensions[0],
                      item.dimensions[1],
                      item.dimensions[2],
                    ])
                  }
                  className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-center text-slate-100"
                />
              </label>
              <label className="block">
                <span className="text-[10px] text-slate-400">H (m)</span>
                <input
                  type="number"
                  step={0.05}
                  min={0.02}
                  max={3.5}
                  value={Number(item.dimensions[1].toFixed(2))}
                  onChange={(e) =>
                    updateFurnitureDimensions(item.id, [
                      item.dimensions[0],
                      Number(e.target.value) || item.dimensions[1],
                      item.dimensions[2],
                    ])
                  }
                  className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-center text-slate-100"
                />
              </label>
              <label className="block">
                <span className="text-[10px] text-slate-400">D (m)</span>
                <input
                  type="number"
                  step={0.05}
                  min={0.2}
                  max={6.0}
                  value={Number(item.dimensions[2].toFixed(2))}
                  onChange={(e) =>
                    updateFurnitureDimensions(item.id, [
                      item.dimensions[0],
                      item.dimensions[1],
                      Number(e.target.value) || item.dimensions[2],
                    ])
                  }
                  className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-center text-slate-100"
                />
              </label>
            </div>

            <div className="pt-1">
              <div className="mb-1 text-[11px] text-slate-400">Primary Finish</div>
              <MaterialSelect
                value={item.primaryMaterial}
                onChange={(m) => updateFurnitureMaterial(item.id, m)}
              />
            </div>

            {item.secondaryMaterial && (
              <div className="pt-1">
                <div className="mb-1 text-[11px] text-slate-400">Accent Finish</div>
                <MaterialSelect
                  value={item.secondaryMaterial}
                  onChange={(m) => updateFurnitureSecondaryMaterial(item.id, m)}
                />
              </div>
            )}

            {item.interactive && (
              <button
                onClick={() => toggleFurnitureActive(item.id)}
                className={`mt-1 w-full rounded-md px-3 py-2 text-xs font-semibold transition-colors ${
                  item.isActive
                    ? 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-500/40'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Power State: {item.isActive ? 'ON (Click to Turn Off)' : 'OFF (Click to Turn On)'}
              </button>
            )}

            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                onClick={() => duplicateFurniture(item.id)}
                className="flex items-center justify-center gap-1 rounded-md bg-slate-800 px-2 py-1.5 font-medium text-sky-300 hover:bg-slate-700"
              >
                <Copy className="h-3.5 w-3.5" />
                Duplicate
              </button>
              <button
                onClick={() => deleteFurniture(item.id)}
                className="flex items-center justify-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-1.5 font-medium text-rose-300 hover:bg-rose-500/20"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (selected.kind === 'fixture') {
      const fix = project.fixtures.find((f) => f.id === selected.id);
      if (!fix) return null;
      return (
        <div className="space-y-4">
          <SectionHeader title="Interactive Fixture" subtitle={fix.name} />
          <div className="space-y-2 text-xs">
            <InfoRow label="Kind" value={fix.kind.replace('-', ' ')} />
            <InfoRow
              label="Position"
              value={`${fix.position[0].toFixed(2)}, ${fix.position[1].toFixed(2)}, ${fix.position[2].toFixed(2)} m`}
            />
            <button
              onClick={() => toggleFixture(fix.id)}
              className={`mt-2 w-full rounded-md px-3 py-2 text-xs font-semibold transition-colors ${
                fix.isOn
                  ? 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-500/40'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {fix.kind === 'curtain'
                ? fix.isOn
                  ? 'State: OPEN (Click to Close)'
                  : 'State: CLOSED (Click to Open)'
                : fix.isOn
                ? 'State: ON (Click to Turn Off)'
                : 'State: OFF (Click to Turn On)'}
            </button>
          </div>
        </div>
      );
    }

    if (selected.kind === 'stair') {
      const stair = project.stairs.find((s) => s.id === selected.id);
      if (!stair) return null;
      return (
        <div className="space-y-4">
          <SectionHeader title="Staircase Inspector" subtitle={stair.name} />
          <div className="space-y-2 text-xs">
            <InfoRow label="Steps" value={`${stair.stepCount}`} />
            <InfoRow label="Total Rise" value={formatLength(stair.totalRise, project.units)} />
            <InfoRow label="Total Run" value={formatLength(stair.totalRun, project.units)} />
            <InfoRow label="Width" value={formatLength(stair.width, project.units)} />
            <InfoRow
              label="Riser / Tread"
              value={`${(stair.totalRise / stair.stepCount).toFixed(2)} m / ${(stair.totalRun / stair.stepCount).toFixed(2)} m`}
            />
          </div>
        </div>
      );
    }

    if (selected.kind === 'floor') {
      const floor = project.floors.find((f) => f.id === selected.id);
      if (!floor) return null;
      return (
        <div className="space-y-4">
          <SectionHeader title="Floor Level" subtitle={floor.name} />
          <div className="space-y-2 text-xs">
            <InfoRow label="Elevation" value={formatLength(floor.elevation, project.units)} />
            <InfoRow
              label="Ceiling Height"
              value={formatLength(floor.ceilingHeight, project.units)}
            />
            <InfoRow
              label="Slab Thickness"
              value={formatLength(floor.slabThickness, project.units)}
            />
            <label className="block pt-2">
              <span className="text-[11px] text-slate-400">
                Adjust Ceiling Height (m)
              </span>
              <input
                type="number"
                step={0.1}
                min={2.4}
                max={4.5}
                value={Number(floor.ceilingHeight.toFixed(2))}
                onChange={(e) =>
                  updateFloorCeilingHeight(
                    floor.id,
                    Number(e.target.value) || floor.ceilingHeight
                  )
                }
                className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-100"
              />
            </label>
          </div>
        </div>
      );
    }

    return (
      <div className="text-xs text-slate-400">
        Select a room, wall, door, window, staircase, or furniture piece in the
        viewport or browser.
      </div>
    );
  };

  return (
    <aside className="flex h-full w-60 shrink-0 flex-col border-l border-slate-800 bg-slate-950 text-slate-200">
      <div className="flex items-center justify-between border-b border-slate-800 px-3.5 py-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Inspector
        </span>
        <button
          onClick={resetProject}
          title="Restore sample house defaults"
          className="flex items-center gap-1 rounded px-2 py-1 text-[11px] text-slate-400 hover:bg-slate-800 hover:text-slate-200"
        >
          <RotateCcw className="h-3 w-3" />
          Reset
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-3.5">{renderContent()}</div>
    </aside>
  );
}

function SectionHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="border-b border-slate-800 pb-2">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-400">
        {title}
      </div>
      <div className="mt-0.5 text-sm font-semibold text-slate-100">{subtitle}</div>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between rounded bg-slate-900/70 px-2.5 py-1.5">
      <span className="text-slate-400">{label}</span>
      <span className="font-medium capitalize text-slate-100">{value}</span>
    </div>
  );
}

function MaterialSelect({
  value,
  onChange,
}: {
  value: MaterialId;
  onChange: (mat: MaterialId) => void;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as MaterialId)}
      className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-100"
    >
      {MATERIAL_LIST.map((m) => (
        <option key={m.id} value={m.id}>
          {m.name}
        </option>
      ))}
    </select>
  );
}
