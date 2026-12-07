import {
  Box,
  Compass,
  Footprints,
  Home,
  LayoutGrid,
  Moon,
  RotateCcw,
  Sun,
  Sunrise,
} from 'lucide-react';
import type { LightingPreset, ViewMode } from '@/engine/schema/types';
import { useProjectStore } from '@/store/useProjectStore';

export function BottomControlsBar() {
  const project = useProjectStore((s) => s.project);
  const viewMode = useProjectStore((s) => s.viewMode);
  const activeFloorId = useProjectStore((s) => s.activeFloorId);
  const lightingPreset = useProjectStore((s) => s.lightingPreset);

  const setViewMode = useProjectStore((s) => s.setViewMode);
  const setActiveFloorId = useProjectStore((s) => s.setActiveFloorId);
  const setLightingPreset = useProjectStore((s) => s.setLightingPreset);
  const triggerCameraReset = useProjectStore((s) => s.triggerCameraReset);
  const triggerPlayerReset = useProjectStore((s) => s.triggerPlayerReset);

  const viewModes: { id: ViewMode; label: string; icon: typeof Box }[] = [
    { id: 'plan2d', label: '2D Plan', icon: LayoutGrid },
    { id: '3d', label: '3D View', icon: Box },
    { id: 'dollhouse', label: 'Dollhouse', icon: Home },
  ];

  const lightingOptions: {
    id: LightingPreset;
    label: string;
    icon: typeof Sun;
  }[] = [
    { id: 'twilight', label: 'Dusk', icon: Sunrise },
    { id: 'day', label: 'Day', icon: Sun },
    { id: 'evening', label: 'Sunset', icon: Sunrise },
    { id: 'night', label: 'Night', icon: Moon },
  ];

  return (
    <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-200">
      {/* Mode switcher */}
      <div className="flex items-center gap-1.5">
        <div className="flex overflow-hidden rounded-lg border border-slate-800 bg-slate-900 p-0.5">
          {viewModes.map((m) => {
            const Icon = m.icon;
            const active = viewMode === m.id;
            return (
              <button
                key={m.id}
                onClick={() => setViewMode(m.id)}
                className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-medium transition-colors ${
                  active
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>

        {viewMode === 'walkthrough' ? (
          <button
            onClick={() => setViewMode('3d')}
            className="flex items-center gap-1.5 rounded-lg bg-rose-500 px-3 py-1.5 font-semibold text-white shadow hover:bg-rose-400"
          >
            <Footprints className="h-3.5 w-3.5" />
            <span>Exit Walkthrough</span>
          </button>
        ) : (
          <button
            onClick={() => setViewMode('walkthrough')}
            className="flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 font-semibold text-slate-950 shadow hover:bg-emerald-400"
          >
            <Footprints className="h-3.5 w-3.5" />
            <span>Enter Walkthrough</span>
          </button>
        )}
      </div>

      {/* Floor selector */}
      <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 p-0.5">
        <button
          onClick={() => setActiveFloorId('all')}
          disabled={viewMode === 'walkthrough'}
          className={`rounded-md px-2.5 py-1 font-medium transition-colors disabled:opacity-40 ${
            activeFloorId === 'all'
              ? 'bg-slate-700 text-white'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          All Floors
        </button>
        {project.floors.map((floor) => (
          <button
            key={floor.id}
            onClick={() => setActiveFloorId(floor.id)}
            disabled={viewMode === 'walkthrough'}
            className={`rounded-md px-2.5 py-1 font-medium transition-colors disabled:opacity-40 ${
              activeFloorId === floor.id
                ? 'bg-slate-700 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {floor.name}
          </button>
        ))}
      </div>

      {/* Lighting & Camera/Player Reset */}
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-0.5 rounded-lg border border-slate-800 bg-slate-900 p-0.5">
          {lightingOptions.map((opt) => {
            const Icon = opt.icon;
            const active = lightingPreset === opt.id;
            return (
              <button
                key={opt.id}
                onClick={() => setLightingPreset(opt.id)}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition-colors ${
                  active
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>

        <button
          onClick={
            viewMode === 'walkthrough' ? triggerPlayerReset : triggerCameraReset
          }
          className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-medium text-slate-200 hover:bg-slate-800"
          title={
            viewMode === 'walkthrough'
              ? 'Reset player to entrance approach (R)'
              : 'Reset orbit camera'
          }
        >
          {viewMode === 'walkthrough' ? (
            <>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Position</span>
            </>
          ) : (
            <>
              <Compass className="h-3.5 w-3.5" />
              <span>Reset Camera</span>
            </>
          )}
        </button>
      </div>
    </footer>
  );
}
