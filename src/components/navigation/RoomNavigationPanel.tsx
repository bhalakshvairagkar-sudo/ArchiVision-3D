import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  DoorOpen,
  Navigation,
  Route,
  Square,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  analyzeProjectRooms,
  type NavigationStatus,
} from '@/engine/navigation/roomNavigation';
import { useProjectStore } from '@/store/useProjectStore';
import { formatArea, formatLength } from '@/utils/units';

const STATUS_BADGE: Record<
  NavigationStatus,
  { label: string; classes: string }
> = {
  idle: { label: 'Idle', classes: 'bg-slate-800 text-slate-300' },
  'destination-selected': {
    label: 'Destination Selected',
    classes: 'bg-sky-500/20 text-sky-300',
  },
  'route-calculating': {
    label: 'Route Calculating',
    classes: 'bg-amber-500/20 text-amber-300',
  },
  navigating: {
    label: 'Navigating',
    classes: 'bg-emerald-500/20 text-emerald-300',
  },
  'destination-reached': {
    label: 'Destination Reached',
    classes: 'bg-emerald-500/25 text-emerald-200',
  },
  'route-unavailable': {
    label: 'Route Unavailable',
    classes: 'bg-rose-500/20 text-rose-300',
  },
  'navigation-cancelled': {
    label: 'Navigation Cancelled',
    classes: 'bg-amber-500/20 text-amber-200',
  },
};

export function RoomNavigationPanel({ compact = false }: { compact?: boolean }) {
  const project = useProjectStore((s) => s.project);
  const nav = useProjectStore((s) => s.navigation);
  const selectNavigationRoom = useProjectStore((s) => s.selectNavigationRoom);
  const startNavigationToRoom = useProjectStore((s) => s.startNavigationToRoom);
  const cancelNavigation = useProjectStore((s) => s.cancelNavigation);
  const setAutoOpenDoors = useProjectStore((s) => s.setAutoOpenDoors);
  const setActiveFloorId = useProjectStore((s) => s.setActiveFloorId);
  const setMinimapFloorId = useProjectStore((s) => s.setMinimapFloorId);
  const openBlockingDoorsAndNavigate = useProjectStore(
    (s) => s.openBlockingDoorsAndNavigate
  );

  const [floorFilter, setFloorFilter] = useState<string>('all');

  const roomsMeta = useMemo(() => analyzeProjectRooms(project), [project]);
  const selectedMeta = useMemo(
    () => roomsMeta.find((r) => r.roomId === nav.selectedRoomId) ?? roomsMeta[0],
    [roomsMeta, nav.selectedRoomId]
  );

  const sortedFloors = useMemo(
    () => [...project.floors].sort((a, b) => a.levelIndex - b.levelIndex),
    [project.floors]
  );

  const badge = STATUS_BADGE[nav.status];

  const handleFloorSwitch = (floorId: string) => {
    setFloorFilter(floorId);
    setMinimapFloorId(floorId === 'all' ? project.floors[0]?.id ?? null : floorId);
    if (floorId !== 'all') {
      setActiveFloorId(floorId);
    } else {
      setActiveFloorId('all');
    }
  };

  return (
    <div className={`space-y-3 text-xs ${compact ? 'p-1' : ''}`}>
      {/* Navigation Status Header */}
      <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/70 px-2.5 py-2">
        <div className="flex items-center gap-1.5 font-semibold text-slate-200">
          <Compass className="h-3.5 w-3.5 text-sky-400" />
          <span>Room Navigation</span>
        </div>
        <span
          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${badge.classes}`}
        >
          {badge.label}
        </span>
      </div>

      {/* Floor Filter / Selector */}
      <div className="flex flex-wrap gap-1">
        <button
          onClick={() => handleFloorSwitch('all')}
          className={`rounded px-2 py-1 text-[10px] font-medium ${
            floorFilter === 'all'
              ? 'bg-sky-500 text-slate-950'
              : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
          }`}
        >
          All Floors
        </button>
        {sortedFloors.map((fl) => (
          <button
            key={fl.id}
            onClick={() => handleFloorSwitch(fl.id)}
            className={`rounded px-2 py-1 text-[10px] font-medium ${
              floorFilter === fl.id
                ? 'bg-sky-500 text-slate-950'
                : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            {fl.name}
          </button>
        ))}
      </div>

      {/* Auto-Open Doors toggle */}
      <label className="flex items-center justify-between rounded-lg bg-slate-900/60 px-2.5 py-1.5 text-[11px] text-slate-300">
        <span>Auto-open closed doors on route</span>
        <input
          type="checkbox"
          checked={nav.autoOpenDoors}
          onChange={(e) => {
            setAutoOpenDoors(e.target.checked);
            if (nav.selectedRoomId) {
              setTimeout(() => selectNavigationRoom(nav.selectedRoomId), 0);
            }
          }}
          className="accent-emerald-400"
        />
      </label>

      {/* Dynamic Room Directory */}
      <div className="max-h-48 space-y-2.5 overflow-y-auto pr-0.5">
        {sortedFloors
          .filter((fl) => floorFilter === 'all' || fl.id === floorFilter)
          .map((floor) => {
            const floorRooms = roomsMeta.filter((r) => r.floorId === floor.id);
            return (
              <div key={floor.id}>
                <div className="mb-1 px-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {floor.name} (Level {floor.levelIndex} •{' '}
                  {formatLength(floor.elevation, project.units)})
                </div>
                <div className="space-y-1">
                  {floorRooms.map((rm) => {
                    const isSelected = nav.selectedRoomId === rm.roomId;
                    return (
                      <button
                        key={rm.roomId}
                        onClick={() => selectNavigationRoom(rm.roomId)}
                        className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left transition-colors ${
                          isSelected
                            ? 'bg-sky-500/20 text-sky-200 ring-1 ring-sky-500/50'
                            : 'bg-slate-900/40 text-slate-200 hover:bg-slate-900'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="truncate font-medium">{rm.name}</div>
                          <div className="text-[10px] text-slate-400">
                            {formatArea(rm.areaSqM, 'm')} •{' '}
                            {formatArea(rm.areaSqM, 'ft')}
                          </div>
                        </div>
                        <span className="ml-2 shrink-0 rounded bg-slate-800 px-1.5 py-0.5 text-[9px] capitalize text-slate-400">
                          {rm.category}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
      </div>

      {/* Selected Room Information & Navigate Action */}
      {selectedMeta && (
        <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/80 p-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-sky-400">
                Selected Room
              </div>
              <div className="text-sm font-bold text-white">
                {selectedMeta.name}
              </div>
            </div>
            <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300">
              Floor {selectedMeta.floorLevel}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5 text-[11px]">
            <div className="rounded bg-slate-950/70 px-2 py-1">
              <div className="text-[10px] text-slate-400">Dimensions</div>
              <div className="font-medium text-slate-100">
                {formatLength(selectedMeta.bounds.width, project.units, 1)} ×{' '}
                {formatLength(selectedMeta.bounds.depth, project.units, 1)}
              </div>
            </div>
            <div className="rounded bg-slate-950/70 px-2 py-1">
              <div className="text-[10px] text-slate-400">Area</div>
              <div className="font-medium text-slate-100">
                {formatArea(selectedMeta.areaSqM, 'm')} ({formatArea(selectedMeta.areaSqM, 'ft')})
              </div>
            </div>
          </div>

          <div className="text-[11px]">
            <span className="text-slate-400">Connected: </span>
            <span className="text-slate-200">
              {selectedMeta.connectedRoomNames.length > 0
                ? selectedMeta.connectedRoomNames.join(', ')
                : 'None (Isolated)'}
            </span>
          </div>

          {nav.estimatedDistance > 0 && nav.status !== 'route-unavailable' && (
            <div className="flex items-center gap-1.5 text-[11px] text-cyan-300">
              <Route className="h-3.5 w-3.5" />
              <span>
                Route: {nav.estimatedDistance} m ({nav.waypoints.length} waypoints)
              </span>
            </div>
          )}

          {nav.status === 'route-unavailable' && nav.statusReason && (
            <div className="space-y-2 rounded-lg border border-rose-500/40 bg-rose-500/10 p-2 text-[11px] text-rose-200">
              <div className="flex items-start gap-1.5">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                <span>{nav.statusReason}</span>
              </div>
              {nav.blockingDoorIds.length > 0 && (
                <button
                  onClick={openBlockingDoorsAndNavigate}
                  className="flex w-full items-center justify-center gap-1 rounded bg-emerald-500 px-2 py-1 text-[11px] font-semibold text-slate-950 hover:bg-emerald-400"
                >
                  <DoorOpen className="h-3.5 w-3.5" />
                  Open Blocking Door & Navigate
                </button>
              )}
            </div>
          )}

          {nav.status === 'destination-reached' && (
            <div className="flex items-center gap-1.5 rounded-lg bg-emerald-500/15 px-2.5 py-1.5 text-[11px] text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{nav.statusReason ?? 'Arrived safely.'}</span>
            </div>
          )}

          {nav.status === 'navigating' ? (
            <button
              onClick={cancelNavigation}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-rose-500 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-400"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              Cancel Navigation
            </button>
          ) : (
            <button
              onClick={() => startNavigationToRoom(selectedMeta.roomId)}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-slate-950 shadow hover:bg-emerald-400"
            >
              <Navigation className="h-3.5 w-3.5" />
              Navigate to {selectedMeta.name}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
