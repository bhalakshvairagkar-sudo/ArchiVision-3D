import {
  Compass,
  Footprints,
  Info,
  LogOut,
  MousePointerClick,
  Navigation,
  RotateCcw,
  Sliders,
  Square,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { HouseMinimap } from '@/components/navigation/HouseMinimap';
import { RoomNavigationPanel } from '@/components/navigation/RoomNavigationPanel';
import { RoomQuickEditor } from '@/components/navigation/RoomQuickEditor';
import type { GeneratedHouseGeometry } from '@/engine/geometry/types';
import { MATERIAL_CATALOG } from '@/engine/materials/catalog';
import { useProjectStore } from '@/store/useProjectStore';
import { formatLength } from '@/utils/units';

interface WalkthroughHUDProps {
  geometry: GeneratedHouseGeometry;
}

export function WalkthroughHUD({ geometry }: WalkthroughHUDProps) {
  const [navDrawerOpen, setNavDrawerOpen] = useState(false);
  const [roomEditorOpen, setRoomEditorOpen] = useState(false);

  const project = useProjectStore((s) => s.project);
  const viewMode = useProjectStore((s) => s.viewMode);
  const walkthrough = useProjectStore((s) => s.walkthrough);
  const nav = useProjectStore((s) => s.navigation);
  const fps = useProjectStore((s) => s.fpsEstimate);
  const setViewMode = useProjectStore((s) => s.setViewMode);
  const triggerPlayerReset = useProjectStore((s) => s.triggerPlayerReset);
  const setTelemetry = useProjectStore((s) => s.setWalkthroughTelemetry);
  const interactWithTarget = useProjectStore((s) => s.interactWithTarget);
  const clearInspectedFurniture = useProjectStore(
    (s) => s.clearInspectedFurniture
  );
  const cancelNavigation = useProjectStore((s) => s.cancelNavigation);

  if (viewMode !== 'walkthrough') return null;

  const currentFloor = project.floors.find(
    (f) => f.id === walkthrough.currentFloorId
  );

  const inspectedItem = walkthrough.inspectedFurnitureId
    ? project.furniture.find((f) => f.id === walkthrough.inspectedFurnitureId)
    : undefined;
  const inspectedRoom = inspectedItem
    ? project.rooms.find((r) => r.id === inspectedItem.roomId)
    : undefined;

  const navTargetRoom = nav.selectedRoomId
    ? project.rooms.find((r) => r.id === nav.selectedRoomId)
    : undefined;

  const standingRoom = project.rooms.find(
    (r) =>
      r.floorId === walkthrough.currentFloorId &&
      walkthrough.playerFeetPos[0] >= r.bounds.x &&
      walkthrough.playerFeetPos[0] <= r.bounds.x + r.bounds.width &&
      walkthrough.playerFeetPos[2] >= r.bounds.z &&
      walkthrough.playerFeetPos[2] <= r.bounds.z + r.bounds.depth
  );
  const activeEditableRoom = standingRoom ?? navTargetRoom;

  const openEditorSafely = () => {
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    setNavDrawerOpen(false);
    setRoomEditorOpen((v) => !v);
  };

  const requestLockOnCanvas = () => {
    setTelemetry({ overlayDismissed: true, isPaused: false });
    const canvas = document.querySelector('canvas');
    if (canvas) {
      try {
        const result = canvas.requestPointerLock?.() as
          | Promise<void>
          | undefined;
        if (result && typeof result.catch === 'function') {
          result.catch(() => {
            setTelemetry({
              isPointerLocked: false,
              isPaused: false,
              overlayDismissed: true,
              pointerLockSupported: false,
            });
          });
        }
      } catch {
        setTelemetry({
          isPointerLocked: false,
          isPaused: false,
          overlayDismissed: true,
          pointerLockSupported: false,
        });
      }
    }
  };

  const showOverlay =
    !walkthrough.isPointerLocked &&
    !walkthrough.overlayDismissed &&
    nav.status !== 'navigating';
  const activeTarget = walkthrough.activeTarget;

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-4">
      {/* Top HUD bar */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-2">
          <div className="pointer-events-auto rounded-lg border border-slate-700/70 bg-slate-950/85 px-3.5 py-2 text-xs text-slate-200 backdrop-blur">
            <div className="flex items-center gap-2">
              <Footprints className="h-3.5 w-3.5 text-emerald-400" />
              <span className="font-semibold text-white">
                {walkthrough.currentRoomName}
              </span>
            </div>
            <div className="mt-1 flex items-center gap-3 text-[11px] text-slate-400">
              <span>{currentFloor?.name ?? 'Ground'}</span>
              <span>Elev: {walkthrough.playerFeetPos[1].toFixed(2)} m</span>
              <span>{fps} FPS</span>
            </div>
          </div>

          {/* Active Navigation Status Banner */}
          {nav.status === 'navigating' && navTargetRoom && (
            <div className="pointer-events-auto flex items-center gap-2.5 rounded-lg border border-emerald-500/40 bg-slate-950/90 px-3 py-2 text-xs text-emerald-200 shadow-lg backdrop-blur">
              <Navigation className="h-3.5 w-3.5 animate-pulse text-emerald-400" />
              <div>
                <div className="font-semibold text-white">
                  Navigating to {navTargetRoom.name}
                </div>
                <div className="text-[10px] text-emerald-300">
                  Waypoint {Math.min(nav.currentWaypointIndex + 1, nav.waypoints.length)} /{' '}
                  {nav.waypoints.length} • Press WASD or Cancel for manual control
                </div>
              </div>
              <button
                onClick={cancelNavigation}
                className="ml-1 flex items-center gap-1 rounded bg-rose-500 px-2 py-1 text-[11px] font-semibold text-white hover:bg-rose-400"
              >
                <Square className="h-3 w-3 fill-current" />
                Cancel
              </button>
            </div>
          )}

          {nav.status === 'destination-reached' && nav.statusReason && (
            <div className="pointer-events-auto flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-950/90 px-3 py-1.5 text-xs font-medium text-emerald-200 backdrop-blur">
              <span>{nav.statusReason} — Manual controls active</span>
              {activeEditableRoom && (
                <button
                  onClick={() => {
                    if (document.pointerLockElement) {
                      document.exitPointerLock?.();
                    }
                    setNavDrawerOpen(false);
                    setRoomEditorOpen(true);
                  }}
                  className="flex items-center gap-1 rounded bg-emerald-500 px-2 py-0.5 text-[11px] font-semibold text-slate-950 hover:bg-emerald-400"
                >
                  <Sliders className="h-3 w-3" />
                  Customize Room
                </button>
              )}
            </div>
          )}

          {nav.status === 'route-unavailable' && nav.statusReason && (
            <div className="pointer-events-auto rounded-lg border border-rose-500/40 bg-rose-950/85 px-3 py-1.5 text-xs text-rose-200 backdrop-blur">
              {nav.statusReason}
            </div>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          {activeEditableRoom && (
            <button
              onClick={openEditorSafely}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold backdrop-blur ${
                roomEditorOpen
                  ? 'border-emerald-400 bg-emerald-500 text-slate-950'
                  : 'border-slate-700 bg-slate-950/85 text-emerald-300 hover:bg-slate-800'
              }`}
            >
              <Sliders className="h-3.5 w-3.5" />
              Edit Room
            </button>
          )}
          <button
            onClick={() => {
              setRoomEditorOpen(false);
              setNavDrawerOpen((v) => !v);
            }}
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold backdrop-blur ${
              navDrawerOpen
                ? 'border-sky-400 bg-sky-500 text-slate-950'
                : 'border-slate-700 bg-slate-950/85 text-sky-300 hover:bg-slate-800'
            }`}
          >
            <Compass className="h-3.5 w-3.5" />
            Room Navigator
          </button>
          <button
            onClick={triggerPlayerReset}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950/85 px-3 py-1.5 text-xs font-medium text-slate-200 backdrop-blur hover:bg-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset (R)
          </button>
          <button
            onClick={() => setViewMode('3d')}
            className="flex items-center gap-1.5 rounded-lg bg-rose-500/90 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur hover:bg-rose-400"
          >
            <LogOut className="h-3.5 w-3.5" />
            Exit Walkthrough
          </button>
        </div>
      </div>

      {/* Collapsible Room Navigator Drawer inside Walkthrough */}
      {navDrawerOpen && (
        <div className="pointer-events-auto absolute top-16 right-4 z-30 max-h-[70vh] w-72 overflow-y-auto rounded-xl border border-slate-700 bg-slate-950/95 p-3 shadow-2xl backdrop-blur">
          <RoomNavigationPanel compact />
        </div>
      )}

      {/* Collapsible In-Walkthrough Room Customizer Drawer */}
      {roomEditorOpen && activeEditableRoom && (
        <div className="pointer-events-auto absolute top-16 right-4 z-30 max-h-[74vh] w-76 overflow-y-auto rounded-xl border border-emerald-500/40 bg-slate-950/95 p-3 shadow-2xl backdrop-blur">
          <RoomQuickEditor
            roomId={activeEditableRoom.id}
            onClose={() => setRoomEditorOpen(false)}
          />
        </div>
      )}

      {/* Center crosshair & contextual [E] interaction prompt */}
      {(walkthrough.isPointerLocked ||
        walkthrough.overlayDismissed ||
        nav.status === 'navigating') && (
        <div className="pointer-events-none absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center">
          <div
            className={`h-2.5 w-2.5 rounded-full border transition-transform ${
              activeTarget
                ? 'scale-125 border-emerald-200 bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]'
                : 'border-white/80 bg-sky-300/70'
            }`}
          />

          {activeTarget && nav.status !== 'navigating' && (
            <button
              onClick={() => interactWithTarget(activeTarget)}
              className="pointer-events-auto mt-4 flex items-center gap-2 rounded-lg border border-emerald-400/50 bg-slate-950/90 px-3 py-1.5 text-xs text-slate-100 shadow-lg backdrop-blur hover:bg-slate-900"
            >
              <kbd className="rounded bg-emerald-400 px-1.5 py-0.5 text-[11px] font-bold text-slate-950">
                E
              </kbd>
              <div className="text-left">
                <div className="font-semibold text-white">
                  {activeTarget.label}
                </div>
                {activeTarget.sublabel && (
                  <div className="text-[10px] text-emerald-300">
                    {activeTarget.sublabel}
                  </div>
                )}
              </div>
            </button>
          )}
        </div>
      )}

      {/* Furniture Inspection Card */}
      {inspectedItem && (
        <div className="pointer-events-auto absolute right-4 bottom-16 w-64 rounded-xl border border-sky-500/40 bg-slate-950/92 p-3 text-xs text-slate-200 shadow-xl backdrop-blur">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5 font-semibold text-sky-300">
              <Info className="h-3.5 w-3.5" />
              <span>{inspectedItem.name}</span>
            </div>
            <button
              onClick={clearInspectedFurniture}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-2 space-y-1 text-[11px]">
            <div className="flex justify-between">
              <span className="text-slate-400">Room</span>
              <span>{inspectedRoom?.name ?? 'Interior'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Dimensions</span>
              <span>
                {formatLength(inspectedItem.dimensions[0], project.units)} ×{' '}
                {formatLength(inspectedItem.dimensions[1], project.units)} ×{' '}
                {formatLength(inspectedItem.dimensions[2], project.units)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Finish</span>
              <span>{MATERIAL_CATALOG[inspectedItem.primaryMaterial]?.name}</span>
            </div>
          </div>
        </div>
      )}

      {/* Pointer-lock / Pause instruction banner */}
      {showOverlay && (
        <div className="pointer-events-auto mx-auto my-auto max-w-sm rounded-xl border border-slate-700 bg-slate-950/90 p-4 text-center shadow-2xl backdrop-blur">
          <MousePointerClick className="mx-auto mb-2 h-6 w-6 text-emerald-400" />
          <div className="text-sm font-semibold text-white">
            First-Person Walkthrough Ready
          </div>
          <p className="mt-1 text-xs text-slate-300">
            Click below to lock mouse look, press{' '}
            <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-[11px]">
              E
            </kbd>{' '}
            to interact, or use <strong>Room Navigator</strong> for guided
            pathfinding.
          </p>
          <div className="mt-3 flex justify-center gap-2">
            <button
              onClick={requestLockOnCanvas}
              className="rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
            >
              Lock Mouse & Walk
            </button>
            <button
              onClick={() => setViewMode('3d')}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              Back to Editor
            </button>
          </div>
        </div>
      )}

      {/* Bottom Bar: Live Minimap (left) + Keybind Legend (center) */}
      <div className="flex items-end justify-between gap-4">
        <HouseMinimap geometry={geometry} />

        <div className="mx-auto rounded-full border border-slate-700/70 bg-slate-950/80 px-4 py-1.5 text-[11px] text-slate-300 backdrop-blur">
          <span className="font-semibold text-emerald-300">WASD</span> Move •{' '}
          <span className="font-semibold text-emerald-300">Mouse</span> Look •{' '}
          <span className="font-semibold text-emerald-300">E</span> Interact •{' '}
          <span className="font-semibold text-emerald-300">Shift</span> Sprint •{' '}
          <span className="font-semibold text-emerald-300">R</span> Reset
        </div>

        <div className="w-56 shrink-0" />
      </div>
    </div>
  );
}
