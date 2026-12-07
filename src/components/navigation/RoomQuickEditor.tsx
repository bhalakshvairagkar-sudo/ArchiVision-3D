import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Copy,
  Lightbulb,
  Palette,
  Plus,
  RotateCw,
  Sliders,
  Sofa,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { ASSET_MANIFEST } from '@/assets/manifests/assetManifest';
import { MATERIAL_LIST } from '@/engine/materials/catalog';
import { checkFurniturePlacement } from '@/engine/placement/furniturePlacement';
import type { MaterialId } from '@/engine/schema/types';
import { useProjectStore } from '@/store/useProjectStore';
import { formatArea, formatLength } from '@/utils/units';

interface RoomQuickEditorProps {
  roomId: string;
  onClose?: () => void;
}

type EditorTab = 'finishes' | 'furniture' | 'lights';

const LIGHT_TEMPS = [
  { label: 'Warm', color: '#ffd9a8' },
  { label: 'Neutral', color: '#fff3df' },
  { label: 'Cool', color: '#e6f2ff' },
] as const;

export function RoomQuickEditor({ roomId, onClose }: RoomQuickEditorProps) {
  const [tab, setTab] = useState<EditorTab>('finishes');
  const [includeExtWalls, setIncludeExtWalls] = useState(false);
  const [selectedAssetId, setSelectedAssetId] = useState(
    ASSET_MANIFEST[0].assetId
  );
  const [editingItemId, setEditingItemId] = useState<string | null>(null);

  const project = useProjectStore((s) => s.project);
  const canUndo = useProjectStore((s) => s.past.length > 0);
  const undo = useProjectStore((s) => s.undo);
  const updateRoomName = useProjectStore((s) => s.updateRoomName);
  const updateRoomFloorMaterial = useProjectStore((s) => s.updateRoomFloorMaterial);
  const updateRoomWallsMaterial = useProjectStore((s) => s.updateRoomWallsMaterial);
  const updateRoomDimensions = useProjectStore((s) => s.updateRoomDimensions);
  const toggleRoomLight = useProjectStore((s) => s.toggleRoomLight);
  const updateRoomLighting = useProjectStore((s) => s.updateRoomLighting);
  const toggleFixture = useProjectStore((s) => s.toggleFixture);
  const toggleOpeningOpen = useProjectStore((s) => s.toggleOpeningOpen);
  const addFurnitureFromAsset = useProjectStore((s) => s.addFurnitureFromAsset);
  const updateFurniturePosition = useProjectStore((s) => s.updateFurniturePosition);
  const updateFurnitureRotation = useProjectStore((s) => s.updateFurnitureRotation);
  const updateFurnitureDimensions = useProjectStore(
    (s) => s.updateFurnitureDimensions
  );
  const updateFurnitureMaterial = useProjectStore((s) => s.updateFurnitureMaterial);
  const duplicateFurniture = useProjectStore((s) => s.duplicateFurniture);
  const deleteFurniture = useProjectStore((s) => s.deleteFurniture);
  const toggleFurnitureActive = useProjectStore((s) => s.toggleFurnitureActive);

  const room = project.rooms.find((r) => r.id === roomId);

  const roomFurniture = useMemo(
    () => project.furniture.filter((f) => f.roomId === roomId),
    [project.furniture, roomId]
  );

  const roomFixtures = useMemo(
    () => project.fixtures.filter((fx) => fx.roomId === roomId),
    [project.fixtures, roomId]
  );

  const roomOpenings = useMemo(() => {
    if (!room) return [];
    const tol = 0.35;
    const rMinX = room.bounds.x - tol;
    const rMaxX = room.bounds.x + room.bounds.width + tol;
    const rMinZ = room.bounds.z - tol;
    const rMaxZ = room.bounds.z + room.bounds.depth + tol;

    const wallMap = new Map(project.walls.map((w) => [w.id, w]));
    return project.openings.filter((op) => {
      if (op.kind === 'archway') return false;
      const wall = wallMap.get(op.wallId);
      if (!wall || wall.floorId !== room.floorId) return false;
      const len = Math.hypot(
        wall.end[0] - wall.start[0],
        wall.end[1] - wall.start[1]
      ) || 1;
      const ox = wall.start[0] + ((wall.end[0] - wall.start[0]) / len) * op.offset;
      const oz = wall.start[1] + ((wall.end[1] - wall.start[1]) / len) * op.offset;
      return ox >= rMinX && ox <= rMaxX && oz >= rMinZ && oz <= rMaxZ;
    });
  }, [project.walls, project.openings, room]);

  if (!room) {
    return (
      <div className="p-3 text-xs text-slate-400">
        Move inside any room to customize its finishes, furniture, and lighting.
      </div>
    );
  }

  const activeItem =
    roomFurniture.find((f) => f.id === editingItemId) ?? roomFurniture[0] ?? null;
  const activeWarnings = activeItem
    ? checkFurniturePlacement(activeItem, project)
    : [];

  const area = room.bounds.width * room.bounds.depth;

  return (
    <div className="space-y-3 text-xs text-slate-200">
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
            <Sliders className="h-3 w-3" />
            <span>Room Customizer</span>
          </div>
          <div className="truncate text-sm font-bold text-white">{room.name}</div>
          <div className="text-[10px] text-slate-400">
            {formatLength(room.bounds.width, project.units, 1)} ×{' '}
            {formatLength(room.bounds.depth, project.units, 1)} •{' '}
            {formatArea(area, 'm')} ({formatArea(area, 'ft')})
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={undo}
            disabled={!canUndo}
            title="Undo last change"
            className="rounded p-1 text-slate-300 hover:bg-slate-800 disabled:opacity-30"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          {onClose && (
            <button
              onClick={onClose}
              title="Close editor"
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-900 p-0.5">
        <button
          onClick={() => setTab('finishes')}
          className={`flex items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-medium ${
            tab === 'finishes'
              ? 'bg-sky-500 text-slate-950'
              : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Palette className="h-3 w-3" />
          Finishes
        </button>
        <button
          onClick={() => setTab('furniture')}
          className={`flex items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-medium ${
            tab === 'furniture'
              ? 'bg-sky-500 text-slate-950'
              : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Sofa className="h-3 w-3" />
          Items ({roomFurniture.length})
        </button>
        <button
          onClick={() => setTab('lights')}
          className={`flex items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-medium ${
            tab === 'lights'
              ? 'bg-sky-500 text-slate-950'
              : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Lightbulb className="h-3 w-3" />
          Lights
        </button>
      </div>

      {tab === 'finishes' && (
        <div className="space-y-3">
          <label className="block">
            <span className="text-[11px] text-slate-400">Room Name</span>
            <input
              type="text"
              value={room.name}
              onChange={(e) => updateRoomName(room.id, e.target.value)}
              className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
            />
          </label>

          <label className="block">
            <span className="text-[11px] text-slate-400">Floor Finish</span>
            <select
              value={room.floorMaterial}
              onChange={(e) =>
                updateRoomFloorMaterial(room.id, e.target.value as MaterialId)
              }
              className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-slate-100"
            >
              {MATERIAL_LIST.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>

          <div className="space-y-1.5 rounded-lg border border-slate-800 bg-slate-900/50 p-2.5">
            <span className="block text-[11px] font-medium text-slate-300">
              Apply Wall Finish to Room
            </span>
            <select
              defaultValue="plaster-cream"
              onChange={(e) =>
                updateRoomWallsMaterial(
                  room.id,
                  e.target.value as MaterialId,
                  includeExtWalls
                )
              }
              className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1.5 text-slate-100"
            >
              {MATERIAL_LIST.filter(
                (m) => m.group === 'wall' || m.group === 'wood'
              ).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
            <label className="flex items-center gap-2 pt-0.5 text-[10px] text-slate-400">
              <input
                type="checkbox"
                checked={includeExtWalls}
                onChange={(e) => setIncludeExtWalls(e.target.checked)}
                className="accent-sky-400"
              />
              Include exterior walls touching this room
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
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
        </div>
      )}

      {tab === 'furniture' && (
        <div className="space-y-3">
          {/* Quick add to this room */}
          <div className="flex gap-1.5">
            <select
              value={selectedAssetId}
              onChange={(e) => setSelectedAssetId(e.target.value)}
              className="min-w-0 flex-1 rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-[11px] text-slate-100"
            >
              {ASSET_MANIFEST.map((a) => (
                <option key={a.assetId} value={a.assetId}>
                  {a.name}
                </option>
              ))}
            </select>
            <button
              onClick={() => {
                const asset = ASSET_MANIFEST.find(
                  (a) => a.assetId === selectedAssetId
                );
                if (asset) {
                  addFurnitureFromAsset(asset, room.id);
                }
              }}
              className="flex shrink-0 items-center gap-1 rounded bg-emerald-500 px-2.5 py-1.5 font-semibold text-slate-950 hover:bg-emerald-400"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </div>

          {/* Room item list */}
          <div className="max-h-32 space-y-1 overflow-y-auto">
            {roomFurniture.length === 0 ? (
              <div className="rounded border border-dashed border-slate-700 p-2 text-center text-[11px] text-slate-400">
                No furniture in this room yet.
              </div>
            ) : (
              roomFurniture.map((item) => {
                const active = activeItem?.id === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setEditingItemId(item.id)}
                    className={`flex w-full items-center justify-between rounded px-2 py-1 text-left ${
                      active
                        ? 'bg-sky-500/20 text-sky-200 ring-1 ring-sky-500/40'
                        : 'bg-slate-900/50 text-slate-300 hover:bg-slate-900'
                    }`}
                  >
                    <span className="truncate font-medium">{item.name}</span>
                    <span className="text-[10px] text-slate-400">
                      {item.dimensions[0].toFixed(1)}×{item.dimensions[2].toFixed(1)}m
                    </span>
                  </button>
                );
              })
            )}
          </div>

          {/* Selected item controls */}
          {activeItem && (
            <div className="space-y-2 rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white">
                  {activeItem.name}
                </span>
                <div className="flex gap-1">
                  <button
                    onClick={() =>
                      updateFurnitureRotation(
                        activeItem.id,
                        activeItem.rotationY + Math.PI / 2
                      )
                    }
                    title="Rotate +90°"
                    className="flex items-center gap-0.5 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-sky-300 hover:bg-slate-700"
                  >
                    <RotateCw className="h-3 w-3" />
                    90°
                  </button>
                  <button
                    onClick={() => duplicateFurniture(activeItem.id)}
                    title="Duplicate"
                    className="rounded bg-slate-800 p-1 text-slate-300 hover:bg-slate-700"
                  >
                    <Copy className="h-3 w-3" />
                  </button>
                  <button
                    onClick={() => deleteFurniture(activeItem.id)}
                    title="Delete"
                    className="rounded bg-rose-500/20 p-1 text-rose-300 hover:bg-rose-500/30"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>

              {activeWarnings.length > 0 && (
                <div className="flex items-start gap-1.5 rounded bg-amber-500/15 p-1.5 text-[10px] text-amber-200">
                  <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-amber-400" />
                  <span>{activeWarnings[0].message}</span>
                </div>
              )}

              {/* Directional nudge pad */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] text-slate-400">Move (±0.25m)</span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() =>
                      updateFurniturePosition(
                        activeItem.id,
                        [
                          activeItem.position[0] - 0.25,
                          activeItem.position[1],
                          activeItem.position[2],
                        ],
                        true
                      )
                    }
                    className="rounded bg-slate-800 p-1 hover:bg-slate-700"
                    title="Move West (-X)"
                  >
                    <ArrowLeft className="h-3 w-3" />
                  </button>
                  <button
                    onClick={() =>
                      updateFurniturePosition(
                        activeItem.id,
                        [
                          activeItem.position[0],
                          activeItem.position[1],
                          activeItem.position[2] - 0.25,
                        ],
                        true
                      )
                    }
                    className="rounded bg-slate-800 p-1 hover:bg-slate-700"
                    title="Move North (-Z)"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button
                    onClick={() =>
                      updateFurniturePosition(
                        activeItem.id,
                        [
                          activeItem.position[0],
                          activeItem.position[1],
                          activeItem.position[2] + 0.25,
                        ],
                        true
                      )
                    }
                    className="rounded bg-slate-800 p-1 hover:bg-slate-700"
                    title="Move South (+Z)"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                  <button
                    onClick={() =>
                      updateFurniturePosition(
                        activeItem.id,
                        [
                          activeItem.position[0] + 0.25,
                          activeItem.position[1],
                          activeItem.position[2],
                        ],
                        true
                      )
                    }
                    className="rounded bg-slate-800 p-1 hover:bg-slate-700"
                    title="Move East (+X)"
                  >
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <label className="block">
                  <span className="text-[10px] text-slate-400">W (m)</span>
                  <input
                    type="number"
                    step={0.1}
                    min={0.2}
                    max={5}
                    value={Number(activeItem.dimensions[0].toFixed(2))}
                    onChange={(e) =>
                      updateFurnitureDimensions(activeItem.id, [
                        Number(e.target.value) || activeItem.dimensions[0],
                        activeItem.dimensions[1],
                        activeItem.dimensions[2],
                      ])
                    }
                    className="mt-0.5 w-full rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-center text-slate-100"
                  />
                </label>
                <label className="block">
                  <span className="text-[10px] text-slate-400">D (m)</span>
                  <input
                    type="number"
                    step={0.1}
                    min={0.2}
                    max={5}
                    value={Number(activeItem.dimensions[2].toFixed(2))}
                    onChange={(e) =>
                      updateFurnitureDimensions(activeItem.id, [
                        activeItem.dimensions[0],
                        activeItem.dimensions[1],
                        Number(e.target.value) || activeItem.dimensions[2],
                      ])
                    }
                    className="mt-0.5 w-full rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-center text-slate-100"
                  />
                </label>
              </div>

              <select
                value={activeItem.primaryMaterial}
                onChange={(e) =>
                  updateFurnitureMaterial(
                    activeItem.id,
                    e.target.value as MaterialId
                  )
                }
                className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-slate-100"
              >
                {MATERIAL_LIST.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>

              {activeItem.interactive && (
                <button
                  onClick={() => toggleFurnitureActive(activeItem.id)}
                  className={`w-full rounded py-1 text-[11px] font-semibold ${
                    activeItem.isActive
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  Appliance Power: {activeItem.isActive ? 'ON' : 'OFF'}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {tab === 'lights' && (
        <div className="space-y-3">
          <button
            onClick={() => toggleRoomLight(room.id)}
            className={`w-full rounded-lg px-3 py-2 font-semibold ${
              room.lightOn
                ? 'bg-amber-500/25 text-amber-200 ring-1 ring-amber-400/50'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Ceiling Light: {room.lightOn ? 'ON (Click to Turn Off)' : 'OFF (Click to Turn On)'}
          </button>

          <label className="block">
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

          <div className="flex gap-1">
            {LIGHT_TEMPS.map((t) => (
              <button
                key={t.label}
                onClick={() =>
                  updateRoomLighting(room.id, { lightColor: t.color })
                }
                className={`flex-1 rounded py-1 text-[10px] font-medium ${
                  (room.lightColor ?? '#fff1d6') === t.color
                    ? 'bg-sky-500/25 text-sky-200 ring-1 ring-sky-400/50'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {roomFixtures.length > 0 && (
            <div className="space-y-1 pt-1">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Room Fixtures
              </div>
              {roomFixtures.map((fx) => (
                <button
                  key={fx.id}
                  onClick={() => toggleFixture(fx.id)}
                  className="flex w-full items-center justify-between rounded bg-slate-900/70 px-2.5 py-1.5 hover:bg-slate-800"
                >
                  <span className="truncate">{fx.name}</span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      fx.isOn
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {fx.kind === 'curtain'
                      ? fx.isOn
                        ? 'Open'
                        : 'Closed'
                      : fx.isOn
                      ? 'ON'
                      : 'OFF'}
                  </span>
                </button>
              ))}
            </div>
          )}

          {roomOpenings.length > 0 && (
            <div className="space-y-1 pt-1">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Doors & Windows
              </div>
              {roomOpenings.map((op) => (
                <button
                  key={op.id}
                  onClick={() => toggleOpeningOpen(op.id)}
                  className="flex w-full items-center justify-between rounded bg-slate-900/70 px-2.5 py-1.5 hover:bg-slate-800"
                >
                  <span className="truncate">{op.name}</span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      op.isOpen
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {op.isOpen ? 'Open' : 'Closed'}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
