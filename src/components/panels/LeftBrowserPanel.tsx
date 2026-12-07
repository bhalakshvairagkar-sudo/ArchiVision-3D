import {
  Building2,
  Compass,
  DoorOpen,
  Layers,
  Lightbulb,
  LightbulbOff,
  Palette,
  Plus,
  Sofa,
  SunMedium,
  Trees,
} from 'lucide-react';
import { useState } from 'react';
import {
  ASSET_MANIFEST,
  type AssetCategory,
} from '@/assets/manifests/assetManifest';
import { RoomNavigationPanel } from '@/components/navigation/RoomNavigationPanel';
import { MATERIAL_LIST } from '@/engine/materials/catalog';
import type { MaterialId } from '@/engine/schema/types';
import { useProjectStore } from '@/store/useProjectStore';
import { formatArea } from '@/utils/units';

type BrowserTab = 'structure' | 'nav' | 'openings' | 'catalog' | 'materials' | 'lighting';

const LIGHT_TEMPS = [
  { label: 'Warm', color: '#ffd9a8' },
  { label: 'Neutral', color: '#fff3df' },
  { label: 'Cool', color: '#e6f2ff' },
] as const;

export function LeftBrowserPanel() {
  const [tab, setTab] = useState<BrowserTab>('structure');
  const [assetCategory, setAssetCategory] = useState<'all' | AssetCategory>('all');

  const project = useProjectStore((s) => s.project);
  const selected = useProjectStore((s) => s.selected);
  const activeFloorId = useProjectStore((s) => s.activeFloorId);
  const showColliders = useProjectStore((s) => s.showColliders);
  const snapGridSize = useProjectStore((s) => s.snapGridSize);
  const settings = useProjectStore((s) => s.walkthroughSettings);

  const selectEntity = useProjectStore((s) => s.selectEntity);
  const setActiveFloorId = useProjectStore((s) => s.setActiveFloorId);
  const setSnapGridSize = useProjectStore((s) => s.setSnapGridSize);
  const toggleRoomLight = useProjectStore((s) => s.toggleRoomLight);
  const updateRoomLighting = useProjectStore((s) => s.updateRoomLighting);
  const setAllRoomLights = useProjectStore((s) => s.setAllRoomLights);
  const toggleOpeningOpen = useProjectStore((s) => s.toggleOpeningOpen);
  const toggleFixture = useProjectStore((s) => s.toggleFixture);
  const toggleFurnitureActive = useProjectStore((s) => s.toggleFurnitureActive);
  const addFurnitureFromAsset = useProjectStore((s) => s.addFurnitureFromAsset);
  const updateWallMaterial = useProjectStore((s) => s.updateWallMaterial);
  const updateRoomFloorMaterial = useProjectStore((s) => s.updateRoomFloorMaterial);
  const updateFurnitureMaterial = useProjectStore((s) => s.updateFurnitureMaterial);
  const setShowColliders = useProjectStore((s) => s.setShowColliders);
  const updateWalkthroughSettings = useProjectStore((s) => s.updateWalkthroughSettings);

  const tabs: { id: BrowserTab; label: string; icon: typeof Layers }[] = [
    { id: 'structure', label: 'Spaces', icon: Layers },
    { id: 'nav', label: 'Nav', icon: Compass },
    { id: 'openings', label: 'Doors', icon: DoorOpen },
    { id: 'catalog', label: 'Items', icon: Sofa },
    { id: 'materials', label: 'Finish', icon: Palette },
    { id: 'lighting', label: 'Lights', icon: SunMedium },
  ];

  const applySwatchToSelection = (matId: MaterialId) => {
    if (!selected) return;
    if (selected.kind === 'room') {
      updateRoomFloorMaterial(selected.id, matId);
    } else if (selected.kind === 'wall') {
      updateWallMaterial(selected.id, matId);
    } else if (selected.kind === 'furniture') {
      updateFurnitureMaterial(selected.id, matId);
    }
  };

  const selectionTargetLabel =
    selected?.kind === 'room'
      ? `Room Floor: ${project.rooms.find((r) => r.id === selected.id)?.name ?? ''}`
      : selected?.kind === 'wall'
      ? `Wall: ${project.walls.find((w) => w.id === selected.id)?.name ?? ''}`
      : selected?.kind === 'furniture'
      ? `Item: ${project.furniture.find((f) => f.id === selected.id)?.name ?? ''}`
      : 'Select a Room, Wall, or Furniture item to apply finishes';

  const filteredAssets =
    assetCategory === 'all'
      ? ASSET_MANIFEST
      : ASSET_MANIFEST.filter((a) => a.category === assetCategory);

  return (
    <aside className="flex h-full w-60 shrink-0 flex-col border-r border-slate-800 bg-slate-950 text-slate-200">
      <div className="border-b border-slate-800 px-3.5 py-3">
        <button
          onClick={() => selectEntity({ kind: 'project', id: project.id })}
          className="flex w-full items-center gap-2 text-left hover:text-sky-300"
        >
          <Building2 className="h-4 w-4 text-sky-400" />
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold uppercase tracking-wider text-slate-400">
              Project Browser
            </div>
            <div className="truncate text-sm font-medium text-slate-100">
              {project.name}
            </div>
          </div>
        </button>
      </div>

      {/* Category tabs */}
      <div className="grid grid-cols-6 border-b border-slate-800 bg-slate-900/50">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex flex-col items-center gap-1 py-2 text-[10px] font-medium transition-colors ${
                active
                  ? 'border-b-2 border-sky-400 bg-slate-900 text-sky-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-2.5 text-xs">
        {tab === 'structure' && (
          <div className="space-y-4">
            {project.floors.map((floor) => {
              const floorRooms = project.rooms.filter((r) => r.floorId === floor.id);
              const isIsolated = activeFloorId === floor.id;
              return (
                <div key={floor.id}>
                  <div className="mb-1.5 flex items-center justify-between px-1">
                    <button
                      onClick={() => selectEntity({ kind: 'floor', id: floor.id })}
                      className="font-semibold uppercase tracking-wider text-slate-400 hover:text-slate-200"
                    >
                      {floor.name}
                    </button>
                    <button
                      onClick={() =>
                        setActiveFloorId(isIsolated ? 'all' : floor.id)
                      }
                      className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                        isIsolated
                          ? 'bg-sky-500/20 text-sky-300'
                          : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {isIsolated ? 'Isolated' : 'Isolate'}
                    </button>
                  </div>
                  <div className="space-y-1">
                    {floorRooms.map((room) => {
                      const isSel =
                        selected?.kind === 'room' && selected.id === room.id;
                      const area = room.bounds.width * room.bounds.depth;
                      return (
                        <div
                          key={room.id}
                          className={`flex items-center justify-between rounded-md px-2 py-1.5 transition-colors ${
                            isSel
                              ? 'bg-sky-500/15 text-sky-200 ring-1 ring-sky-500/40'
                              : 'hover:bg-slate-900'
                          }`}
                        >
                          <button
                            onClick={() =>
                              selectEntity({ kind: 'room', id: room.id })
                            }
                            className="flex-1 text-left"
                          >
                            <div className="font-medium">{room.name}</div>
                            <div className="text-[11px] text-slate-400">
                              {formatArea(area, project.units)}
                            </div>
                          </button>
                          <button
                            onClick={() => toggleRoomLight(room.id)}
                            title={room.lightOn ? 'Turn light off' : 'Turn light on'}
                            className={`rounded p-1 ${
                              room.lightOn
                                ? 'text-amber-300 hover:bg-amber-500/15'
                                : 'text-slate-500 hover:bg-slate-800'
                            }`}
                          >
                            {room.lightOn ? (
                              <Lightbulb className="h-3.5 w-3.5" />
                            ) : (
                              <LightbulbOff className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            <div>
              <div className="mb-1.5 px-1 font-semibold uppercase tracking-wider text-slate-400">
                Circulation & Site
              </div>
              {project.stairs.map((stair) => (
                <button
                  key={stair.id}
                  onClick={() => selectEntity({ kind: 'stair', id: stair.id })}
                  className={`mb-1 flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left ${
                    selected?.kind === 'stair' && selected.id === stair.id
                      ? 'bg-sky-500/15 text-sky-200 ring-1 ring-sky-500/40'
                      : 'hover:bg-slate-900'
                  }`}
                >
                  <span>{stair.name}</span>
                  <span className="text-[11px] text-slate-400">
                    {stair.stepCount} steps
                  </span>
                </button>
              ))}
              {project.exterior.slice(0, 6).map((ext) => (
                <button
                  key={ext.id}
                  onClick={() => selectEntity({ kind: 'exterior', id: ext.id })}
                  className={`mb-1 flex w-full items-center gap-2 rounded-md px-2 py-1 text-left ${
                    selected?.kind === 'exterior' && selected.id === ext.id
                      ? 'bg-sky-500/15 text-sky-200 ring-1 ring-sky-500/40'
                      : 'text-slate-300 hover:bg-slate-900'
                  }`}
                >
                  <Trees className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  <span className="truncate">{ext.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === 'nav' && <RoomNavigationPanel />}

        {tab === 'openings' && (
          <div className="space-y-1">
            {project.openings.map((op) => {
              const isSel = selected?.kind === 'opening' && selected.id === op.id;
              return (
                <div
                  key={op.id}
                  className={`flex items-center justify-between rounded-md px-2 py-1.5 ${
                    isSel
                      ? 'bg-sky-500/15 text-sky-200 ring-1 ring-sky-500/40'
                      : 'hover:bg-slate-900'
                  }`}
                >
                  <button
                    onClick={() => selectEntity({ kind: 'opening', id: op.id })}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="truncate font-medium">{op.name}</div>
                    <div className="text-[11px] capitalize text-slate-400">
                      {op.kind} • {op.width.toFixed(2)}m × {op.height.toFixed(2)}m
                    </div>
                  </button>
                  {op.kind !== 'archway' && (
                    <button
                      onClick={() => toggleOpeningOpen(op.id)}
                      className={`ml-2 rounded px-2 py-0.5 text-[10px] font-semibold ${
                        op.isOpen
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {op.isOpen ? 'Open' : 'Closed'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {tab === 'catalog' && (
          <div className="space-y-4">
            {/* Grid Snap Selector */}
            <div className="flex items-center justify-between rounded-md bg-slate-900 px-2.5 py-1.5">
              <span className="text-[11px] text-slate-300">Grid Snap</span>
              <div className="flex gap-1">
                {[0, 0.1, 0.25].map((step) => (
                  <button
                    key={step}
                    onClick={() => setSnapGridSize(step)}
                    className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                      snapGridSize === step
                        ? 'bg-sky-500 text-slate-950'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {step === 0 ? 'Off' : `${step}m`}
                  </button>
                ))}
              </div>
            </div>

            {/* Asset Library */}
            <div>
              <div className="mb-1.5 px-1 font-semibold uppercase tracking-wider text-slate-400">
                Asset Library
              </div>
              <div className="mb-2 flex flex-wrap gap-1">
                {(
                  [
                    'all',
                    'seating',
                    'tables',
                    'bedroom',
                    'kitchen',
                    'bathroom',
                    'lighting',
                    'decor',
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setAssetCategory(cat)}
                    className={`rounded px-2 py-0.5 text-[10px] capitalize ${
                      assetCategory === cat
                        ? 'bg-sky-500/25 text-sky-200 ring-1 ring-sky-500/40'
                        : 'bg-slate-900 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="space-y-1">
                {filteredAssets.map((asset) => (
                  <div
                    key={asset.assetId}
                    className="flex items-center justify-between rounded-md border border-slate-800/80 bg-slate-900/50 px-2 py-1.5"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium text-slate-100">
                        {asset.name}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {asset.defaultDimensions[0]}×{asset.defaultDimensions[1]}×
                        {asset.defaultDimensions[2]}m
                      </div>
                    </div>
                    <button
                      onClick={() => addFurnitureFromAsset(asset)}
                      title="Place in selected/active room"
                      className="ml-2 flex shrink-0 items-center gap-1 rounded bg-sky-500/20 px-2 py-1 text-[10px] font-semibold text-sky-300 hover:bg-sky-500 hover:text-slate-950"
                    >
                      <Plus className="h-3 w-3" />
                      Add
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Placed Items & Interactive Fixtures */}
            <div>
              <div className="mb-1.5 px-1 font-semibold uppercase tracking-wider text-slate-400">
                Placed Items ({project.furniture.length})
              </div>
              <div className="space-y-1">
                {project.furniture.map((item) => {
                  const isSel =
                    selected?.kind === 'furniture' && selected.id === item.id;
                  return (
                    <div
                      key={item.id}
                      className={`flex items-center justify-between rounded-md px-2 py-1.5 ${
                        isSel
                          ? 'bg-sky-500/15 text-sky-200 ring-1 ring-sky-500/40'
                          : 'hover:bg-slate-900'
                      }`}
                    >
                      <button
                        onClick={() =>
                          selectEntity({ kind: 'furniture', id: item.id })
                        }
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="truncate font-medium">{item.name}</div>
                        <div className="text-[11px] capitalize text-slate-400">
                          {item.kind.replace('-', ' ')}
                        </div>
                      </button>
                      {item.interactive && (
                        <button
                          onClick={() => toggleFurnitureActive(item.id)}
                          className={`ml-2 rounded px-2 py-0.5 text-[10px] font-semibold ${
                            item.isActive
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {item.isActive ? 'ON' : 'OFF'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-1.5 px-1 font-semibold uppercase tracking-wider text-slate-400">
                Interactive Fixtures ({project.fixtures.length})
              </div>
              <div className="space-y-1">
                {project.fixtures.map((fix) => {
                  const isSel =
                    selected?.kind === 'fixture' && selected.id === fix.id;
                  return (
                    <div
                      key={fix.id}
                      className={`flex items-center justify-between rounded-md px-2 py-1.5 ${
                        isSel
                          ? 'bg-sky-500/15 text-sky-200 ring-1 ring-sky-500/40'
                          : 'hover:bg-slate-900'
                      }`}
                    >
                      <button
                        onClick={() =>
                          selectEntity({ kind: 'fixture', id: fix.id })
                        }
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="truncate font-medium">{fix.name}</div>
                        <div className="text-[11px] capitalize text-slate-400">
                          {fix.kind.replace('-', ' ')}
                        </div>
                      </button>
                      <button
                        onClick={() => toggleFixture(fix.id)}
                        className={`ml-2 rounded px-2 py-0.5 text-[10px] font-semibold ${
                          fix.isOn
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {fix.kind === 'curtain'
                          ? fix.isOn
                            ? 'Open'
                            : 'Closed'
                          : fix.isOn
                          ? 'ON'
                          : 'OFF'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {tab === 'materials' && (
          <div className="space-y-3">
            <div className="rounded-lg border border-slate-800 bg-slate-900/70 px-2.5 py-2 text-[11px] text-sky-300">
              {selectionTargetLabel}
            </div>

            {(['floor', 'wall', 'wood', 'fabric', 'metal'] as const).map(
              (group) => {
                const mats = MATERIAL_LIST.filter((m) => m.group === group);
                if (mats.length === 0) return null;
                return (
                  <div key={group}>
                    <div className="mb-1.5 px-1 font-semibold uppercase tracking-wider text-slate-400">
                      {group} Finishes
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {mats.map((mat) => (
                        <button
                          key={mat.id}
                          onClick={() => applySwatchToSelection(mat.id)}
                          className="flex items-center gap-2 rounded-md border border-slate-800 bg-slate-900/60 p-1.5 text-left hover:border-sky-500/60"
                        >
                          <span
                            className="h-5 w-5 shrink-0 rounded border border-white/20"
                            style={{ backgroundColor: mat.color }}
                          />
                          <span className="truncate text-[10px] text-slate-200">
                            {mat.name}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              }
            )}
          </div>
        )}

        {tab === 'lighting' && (
          <div className="space-y-4">
            <div className="flex gap-1.5">
              <button
                onClick={() => setAllRoomLights(true)}
                className="flex-1 rounded-md bg-amber-500/20 py-1.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/30"
              >
                All Lights ON
              </button>
              <button
                onClick={() => setAllRoomLights(false)}
                className="flex-1 rounded-md bg-slate-800 py-1.5 text-[11px] font-semibold text-slate-300 hover:bg-slate-700"
              >
                All Lights OFF
              </button>
            </div>

            <div className="space-y-2">
              <div className="px-1 font-semibold uppercase tracking-wider text-slate-400">
                Room Lighting Editor
              </div>
              {project.rooms
                .filter((r) => r.category !== 'balcony' && r.category !== 'terrace')
                .map((room) => (
                  <div
                    key={room.id}
                    className="rounded-lg border border-slate-800 bg-slate-900/50 p-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-slate-100">
                        {room.name}
                      </span>
                      <button
                        onClick={() => toggleRoomLight(room.id)}
                        className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                          room.lightOn
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {room.lightOn ? 'ON' : 'OFF'}
                      </button>
                    </div>

                    <div className="mt-2 flex items-center gap-2">
                      <span className="text-[10px] text-slate-400">Level</span>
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
                        className="flex-1 accent-amber-400"
                      />
                    </div>

                    <div className="mt-1.5 flex gap-1">
                      {LIGHT_TEMPS.map((t) => (
                        <button
                          key={t.label}
                          onClick={() =>
                            updateRoomLighting(room.id, { lightColor: t.color })
                          }
                          className={`flex-1 rounded py-0.5 text-[10px] ${
                            (room.lightColor ?? '#fff1d6') === t.color
                              ? 'bg-sky-500/25 text-sky-200 ring-1 ring-sky-400/50'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
            </div>

            <div className="border-t border-slate-800 pt-3">
              <div className="mb-2 font-semibold uppercase tracking-wider text-slate-400">
                Walkthrough Physics
              </div>

              <label className="mb-2 block">
                <div className="mb-1 flex justify-between text-slate-300">
                  <span>Walk Speed</span>
                  <span>{settings.walkSpeed.toFixed(1)} m/s</span>
                </div>
                <input
                  type="range"
                  min={1.8}
                  max={6.0}
                  step={0.2}
                  value={settings.walkSpeed}
                  onChange={(e) =>
                    updateWalkthroughSettings({
                      walkSpeed: Number(e.target.value),
                    })
                  }
                  className="w-full accent-sky-400"
                />
              </label>

              <label className="mb-2 block">
                <div className="mb-1 flex justify-between text-slate-300">
                  <span>Eye Height</span>
                  <span>{settings.eyeHeight.toFixed(2)} m</span>
                </div>
                <input
                  type="range"
                  min={1.4}
                  max={1.9}
                  step={0.05}
                  value={settings.eyeHeight}
                  onChange={(e) =>
                    updateWalkthroughSettings({
                      eyeHeight: Number(e.target.value),
                    })
                  }
                  className="w-full accent-sky-400"
                />
              </label>

              <label className="mb-2 block">
                <div className="mb-1 flex justify-between text-slate-300">
                  <span>Field of View</span>
                  <span>{settings.fov}°</span>
                </div>
                <input
                  type="range"
                  min={55}
                  max={95}
                  step={1}
                  value={settings.fov}
                  onChange={(e) =>
                    updateWalkthroughSettings({ fov: Number(e.target.value) })
                  }
                  className="w-full accent-sky-400"
                />
              </label>

              <label className="mt-2 flex items-center justify-between rounded-md bg-slate-900 px-2.5 py-2">
                <span>Allow Jump (Space)</span>
                <input
                  type="checkbox"
                  checked={settings.allowJump}
                  onChange={(e) =>
                    updateWalkthroughSettings({ allowJump: e.target.checked })
                  }
                  className="accent-sky-400"
                />
              </label>

              <label className="mt-2 flex items-center justify-between rounded-md bg-slate-900 px-2.5 py-2">
                <span>Show Physics Colliders</span>
                <input
                  type="checkbox"
                  checked={showColliders}
                  onChange={(e) => setShowColliders(e.target.checked)}
                  className="accent-cyan-400"
                />
              </label>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
