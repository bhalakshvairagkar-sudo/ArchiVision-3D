import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Layers,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import {
  type ArchitecturalStyle,
  generateHouseStructureOptions,
  GENERATOR_PRESETS,
  type HouseGeneratorInput,
  type HouseStructureOption,
  type RoomRequirement,
} from '@/engine/generator/proceduralLayout';
import type { ProjectSchema, RoomCategory } from '@/engine/schema/types';
import { validateProjectSchema } from '@/engine/schema/validate';
import { useProjectStore } from '@/store/useProjectStore';
import { formatArea, fromMeters, toMeters } from '@/utils/units';

interface HouseGeneratorModalProps {
  open: boolean;
  onClose: () => void;
}

const ROOM_CATEGORIES: RoomCategory[] = [
  'living',
  'kitchen',
  'dining',
  'bedroom',
  'bathroom',
  'study',
  'garage',
  'hallway',
];

const STYLE_OPTIONS: {
  id: ArchitecturalStyle;
  label: string;
  desc: string;
}[] = [
  {
    id: 'contemporary-timber',
    label: 'Contemporary Timber',
    desc: 'White concrete frame + dark wood slats + glass',
  },
  {
    id: 'warm-limestone',
    label: 'Warm Limestone',
    desc: 'Cream limestone stucco + warm sand accents',
  },
  {
    id: 'minimal-slate',
    label: 'Minimal Slate',
    desc: 'Slate architectural stucco + concrete pavers',
  },
];

function MiniFloorPlanPreview({
  project,
  floorIndex = 0,
}: {
  project: ProjectSchema;
  floorIndex?: number;
}) {
  const floor = project.floors[floorIndex] ?? project.floors[0];
  const rooms = project.rooms.filter((r) => r.floorId === floor.id);
  const walls = project.walls.filter((w) => w.floorId === floor.id);
  const pad = 1.0;
  const vbX = -project.plot.width / 2 - pad;
  const vbZ = -project.plot.length / 2 - pad;
  const vbW = project.plot.width + pad * 2;
  const vbH = project.plot.length + pad * 2;

  return (
    <svg
      viewBox={`${vbX} ${vbZ} ${vbW} ${vbH}`}
      className="h-36 w-full rounded-lg border border-slate-800 bg-[#0b111c]"
    >
      {/* Plot outline */}
      <rect
        x={-project.plot.width / 2}
        y={-project.plot.length / 2}
        width={project.plot.width}
        height={project.plot.length}
        fill="none"
        stroke="rgba(100,116,139,0.35)"
        strokeWidth="0.1"
        strokeDasharray="0.3 0.2"
      />
      {/* Exterior courtyard patio if present */}
      {floorIndex === 0 &&
        project.exterior
          .filter((e) => e.kind === 'patio')
          .map((patio) => (
            <rect
              key={patio.id}
              x={patio.position[0] - patio.dimensions[0] / 2}
              y={patio.position[2] - patio.dimensions[2] / 2}
              width={patio.dimensions[0]}
              height={patio.dimensions[2]}
              fill="rgba(251,191,36,0.16)"
              stroke="rgba(251,191,36,0.45)"
              strokeWidth="0.06"
            />
          ))}
      {/* Rooms */}
      {rooms.map((rm) => (
        <g key={rm.id}>
          <rect
            x={rm.bounds.x}
            y={rm.bounds.z}
            width={rm.bounds.width}
            height={rm.bounds.depth}
            fill={
              rm.category === 'balcony'
                ? 'rgba(148,163,184,0.18)'
                : rm.category === 'hallway'
                ? 'rgba(56,189,248,0.14)'
                : 'rgba(30,41,59,0.9)'
            }
            stroke="rgba(148,163,184,0.28)"
            strokeWidth="0.06"
          />
          <text
            x={rm.bounds.x + rm.bounds.width / 2}
            y={rm.bounds.z + rm.bounds.depth / 2 + 0.14}
            textAnchor="middle"
            fill="#cbd5e1"
            fontSize="0.52"
            fontWeight="600"
          >
            {rm.name.split(' ')[0]}
          </text>
        </g>
      ))}
      {/* Stairs */}
      {project.stairs.map((st) => {
        const len = Math.hypot(st.direction[0], st.direction[1]) || 1;
        const deg =
          (Math.atan2(st.direction[1] / len, st.direction[0] / len) * 180) /
          Math.PI;
        return (
          <rect
            key={st.id}
            x={0}
            y={-st.width / 2}
            width={st.totalRun}
            height={st.width}
            transform={`translate(${st.start[0]}, ${st.start[1]}) rotate(${deg})`}
            fill="rgba(251,191,36,0.35)"
            stroke="#fbbf24"
            strokeWidth="0.07"
          />
        );
      })}
      {/* Walls */}
      {walls.map((w) => (
        <line
          key={w.id}
          x1={w.start[0]}
          y1={w.start[1]}
          x2={w.end[0]}
          y2={w.end[1]}
          stroke={w.isExterior ? '#e2e8f0' : '#94a3b8'}
          strokeWidth={w.isExterior ? '0.2' : '0.12'}
        />
      ))}
    </svg>
  );
}

export function HouseGeneratorModal({ open, onClose }: HouseGeneratorModalProps) {
  const applyGeneratedProject = useProjectStore((s) => s.applyGeneratedProject);
  const [step, setStep] = useState<'requirements' | 'options'>('requirements');
  const [options, setOptions] = useState<HouseStructureOption[]>([]);
  const [previewFloorIdx, setPreviewFloorIdx] = useState(0);

  const [form, setForm] = useState<HouseGeneratorInput>(() => ({
    ...GENERATOR_PRESETS['family-villa'].input,
    rooms: GENERATOR_PRESETS['family-villa'].input.rooms.map((r) => ({ ...r })),
  }));

  if (!open) return null;

  const u = form.units;
  const toDisplay = (m: number) => Number(fromMeters(m, u).toFixed(2));
  const fromDisplay = (val: number) => toMeters(val, u);

  const loadPreset = (key: keyof typeof GENERATOR_PRESETS) => {
    const preset = GENERATOR_PRESETS[key].input;
    setForm({
      ...preset,
      rooms: preset.rooms.map((r) => ({ ...r })),
    });
  };

  const addRoom = () => {
    const nextIdx = form.rooms.length + 1;
    const newReq: RoomRequirement = {
      id: `req-${Date.now().toString(36)}-${nextIdx}`,
      name: `Bedroom ${nextIdx}`,
      category: 'bedroom',
      targetWidth: 4.2,
      targetDepth: 3.8,
      floorPreference: form.floorCount === 2 ? 'upper' : 'ground',
    };
    setForm((prev) => ({ ...prev, rooms: [...prev.rooms, newReq] }));
  };

  const updateRoom = (id: string, patch: Partial<RoomRequirement>) => {
    setForm((prev) => ({
      ...prev,
      rooms: prev.rooms.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
  };

  const removeRoom = (id: string) => {
    if (form.rooms.length <= 1) return;
    setForm((prev) => ({
      ...prev,
      rooms: prev.rooms.filter((r) => r.id !== id),
    }));
  };

  const handleGenerateOptions = () => {
    const generated = generateHouseStructureOptions(form);
    setOptions(generated);
    setPreviewFloorIdx(0);
    setStep('options');
  };

  const handleChooseOption = (option: HouseStructureOption) => {
    applyGeneratedProject(option.project);
    setStep('requirements');
    onClose();
  };

  const requestedRoomArea = form.rooms.reduce(
    (sum, r) => sum + r.targetWidth * r.targetDepth,
    0
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500/15 text-sky-400">
              <Building2 className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">
                {step === 'requirements'
                  ? 'Procedural House Requirements'
                  : 'Choose House Structure Option'}
              </h2>
              <p className="text-xs text-slate-400">
                {step === 'requirements'
                  ? 'Define your plot, style, storeys & rooms — then compare multiple architectural structures'
                  : `4 structural design options generated for "${form.projectName}" (${form.plotWidth.toFixed(
                      1
                    )}m × ${form.plotLength.toFixed(1)}m plot)`}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        {step === 'requirements' ? (
          <div className="flex-1 space-y-5 overflow-y-auto p-5 text-xs">
            {/* Quick Presets */}
            <div>
              <div className="mb-2 font-semibold uppercase tracking-wider text-slate-400">
                Quick Starter Templates
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                {(
                  Object.entries(GENERATOR_PRESETS) as [
                    keyof typeof GENERATOR_PRESETS,
                    (typeof GENERATOR_PRESETS)['family-villa']
                  ][]
                ).map(([key, preset]) => (
                  <button
                    key={key}
                    onClick={() => loadPreset(key)}
                    className="rounded-xl border border-slate-700/80 bg-slate-950/60 p-3 text-left transition-colors hover:border-sky-500/60 hover:bg-slate-800/70"
                  >
                    <div className="font-semibold text-sky-300">{preset.label}</div>
                    <div className="mt-1 text-[11px] text-slate-400">
                      {preset.description}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Plot, Style & Building Parameters */}
            <div className="grid gap-3 rounded-xl border border-slate-800 bg-slate-950/50 p-4 sm:grid-cols-3">
              <label className="block sm:col-span-2">
                <span className="text-[11px] text-slate-400">Project Name</span>
                <input
                  type="text"
                  value={form.projectName}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, projectName: e.target.value }))
                  }
                  className="mt-1 w-full rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
                />
              </label>

              <div>
                <span className="text-[11px] text-slate-400">
                  Input & Display Units
                </span>
                <div className="mt-1 flex overflow-hidden rounded-md border border-slate-700">
                  <button
                    onClick={() => setForm((p) => ({ ...p, units: 'm' }))}
                    className={`flex-1 py-1.5 font-medium ${
                      form.units === 'm'
                        ? 'bg-sky-500 text-slate-950'
                        : 'bg-slate-900 text-slate-300'
                    }`}
                  >
                    Metres (m)
                  </button>
                  <button
                    onClick={() => setForm((p) => ({ ...p, units: 'ft' }))}
                    className={`flex-1 py-1.5 font-medium ${
                      form.units === 'ft'
                        ? 'bg-sky-500 text-slate-950'
                        : 'bg-slate-900 text-slate-300'
                    }`}
                  >
                    Feet (ft)
                  </button>
                </div>
              </div>

              <label className="block">
                <span className="text-[11px] text-slate-400">
                  Plot Width ({u})
                </span>
                <input
                  type="number"
                  step={u === 'm' ? 0.5 : 1}
                  min={toDisplay(11)}
                  max={toDisplay(50)}
                  value={toDisplay(form.plotWidth)}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      plotWidth: fromDisplay(Number(e.target.value) || 14),
                    }))
                  }
                  className="mt-1 w-full rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
                />
              </label>

              <label className="block">
                <span className="text-[11px] text-slate-400">
                  Plot Length ({u})
                </span>
                <input
                  type="number"
                  step={u === 'm' ? 0.5 : 1}
                  min={toDisplay(12)}
                  max={toDisplay(55)}
                  value={toDisplay(form.plotLength)}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      plotLength: fromDisplay(Number(e.target.value) || 18),
                    }))
                  }
                  className="mt-1 w-full rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
                />
              </label>

              <label className="block">
                <span className="text-[11px] text-slate-400">Orientation (°)</span>
                <select
                  value={Math.round(form.orientationDeg / 90) * 90 % 360}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      orientationDeg: Number(e.target.value) || 0,
                    }))
                  }
                  className="mt-1 w-full rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
                >
                  <option value={0}>0° (South Front)</option>
                  <option value={90}>90° (East Front)</option>
                  <option value={180}>180° (North Front)</option>
                  <option value={270}>270° (West Front)</option>
                </select>
              </label>

              <div>
                <span className="text-[11px] text-slate-400">Storeys</span>
                <div className="mt-1 flex overflow-hidden rounded-md border border-slate-700">
                  {([1, 2] as const).map((cnt) => (
                    <button
                      key={cnt}
                      onClick={() => setForm((p) => ({ ...p, floorCount: cnt }))}
                      className={`flex-1 py-1.5 font-medium ${
                        form.floorCount === cnt
                          ? 'bg-sky-500 text-slate-950'
                          : 'bg-slate-900 text-slate-300'
                      }`}
                    >
                      {cnt === 1 ? '1 Floor' : '2 Floors'}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block">
                <span className="text-[11px] text-slate-400">
                  Ceiling Height ({u})
                </span>
                <input
                  type="number"
                  step={0.1}
                  min={toDisplay(2.4)}
                  max={toDisplay(4.5)}
                  value={toDisplay(form.groundCeilingHeight)}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      groundCeilingHeight: fromDisplay(Number(e.target.value) || 3),
                    }))
                  }
                  className="mt-1 w-full rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
                />
              </label>

              <label className="block">
                <span className="text-[11px] text-slate-400">
                  Architectural Style
                </span>
                <select
                  value={form.style ?? 'contemporary-timber'}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      style: e.target.value as ArchitecturalStyle,
                    }))
                  }
                  className="mt-1 w-full rounded-md border border-slate-700 bg-slate-900 px-2 py-1.5 text-slate-100"
                >
                  {STYLE_OPTIONS.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.label}
                    </option>
                  ))}
                </select>
              </label>

              {form.floorCount === 2 && (
                <label className="flex items-center gap-2 pt-1 sm:col-span-3">
                  <input
                    type="checkbox"
                    checked={form.includeBalcony}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        includeBalcony: e.target.checked,
                      }))
                    }
                    className="accent-sky-400"
                  />
                  <span className="text-slate-300">
                    Include cantilevered Front Balcony on First Floor
                  </span>
                </label>
              )}
            </div>

            {/* Room Requirements */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="font-semibold uppercase tracking-wider text-slate-400">
                  Your Room Requirements ({form.rooms.length} rooms • ~
                  {formatArea(requestedRoomArea, u)} target)
                </span>
                <button
                  onClick={addRoom}
                  className="flex items-center gap-1 rounded-md bg-slate-800 px-2.5 py-1 font-medium text-sky-300 hover:bg-slate-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Room
                </button>
              </div>

              <div className="space-y-2">
                {form.rooms.map((room) => (
                  <div
                    key={room.id}
                    className="grid grid-cols-12 items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/60 p-2"
                  >
                    <input
                      type="text"
                      value={room.name}
                      onChange={(e) =>
                        updateRoom(room.id, { name: e.target.value })
                      }
                      className="col-span-4 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-100"
                      placeholder="Room name"
                    />

                    <select
                      value={room.category}
                      onChange={(e) =>
                        updateRoom(room.id, {
                          category: e.target.value as RoomCategory,
                        })
                      }
                      className="col-span-2 rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-slate-200"
                    >
                      {ROOM_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>

                    <select
                      value={room.floorPreference}
                      disabled={form.floorCount === 1}
                      onChange={(e) =>
                        updateRoom(room.id, {
                          floorPreference: e.target
                            .value as RoomRequirement['floorPreference'],
                        })
                      }
                      className="col-span-2 rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-slate-200 disabled:opacity-40"
                    >
                      <option value="ground">Ground</option>
                      <option value="upper">Upper</option>
                      <option value="auto">Auto</option>
                    </select>

                    <div className="col-span-3 flex items-center gap-1">
                      <input
                        type="number"
                        step={0.2}
                        min={toDisplay(2.0)}
                        max={toDisplay(10)}
                        value={toDisplay(room.targetWidth)}
                        onChange={(e) =>
                          updateRoom(room.id, {
                            targetWidth: fromDisplay(Number(e.target.value) || 3),
                          })
                        }
                        title={`Target Width (${u})`}
                        className="w-1/2 rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-center text-slate-100"
                      />
                      <span className="text-slate-500">×</span>
                      <input
                        type="number"
                        step={0.2}
                        min={toDisplay(2.0)}
                        max={toDisplay(10)}
                        value={toDisplay(room.targetDepth)}
                        onChange={(e) =>
                          updateRoom(room.id, {
                            targetDepth: fromDisplay(Number(e.target.value) || 3),
                          })
                        }
                        title={`Target Depth (${u})`}
                        className="w-1/2 rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-center text-slate-100"
                      />
                    </div>

                    <button
                      onClick={() => removeRoom(room.id)}
                      disabled={form.rooms.length <= 1}
                      title="Remove room"
                      className="col-span-1 flex justify-center rounded p-1 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300 disabled:opacity-30"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          /* Step 2: Compare Multiple Structural Design Options */
          <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
            {form.floorCount === 2 && (
              <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2">
                <span className="flex items-center gap-1.5 text-slate-300">
                  <Layers className="h-3.5 w-3.5 text-sky-400" />
                  Preview Floor Plan Level
                </span>
                <div className="flex gap-1">
                  {[0, 1].map((idx) => (
                    <button
                      key={idx}
                      onClick={() => setPreviewFloorIdx(idx)}
                      className={`rounded px-2.5 py-1 text-[11px] font-medium ${
                        previewFloorIdx === idx
                          ? 'bg-sky-500 text-slate-950'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {idx === 0 ? 'Ground Floor' : 'First Floor'}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              {options.map((opt) => {
                const errors = validateProjectSchema(opt.project).filter(
                  (i) => i.severity === 'error'
                );
                return (
                  <div
                    key={opt.archetype}
                    className="flex flex-col justify-between rounded-xl border border-slate-700/80 bg-slate-950/70 p-3.5 transition-colors hover:border-sky-500/60"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-bold text-white">
                            {opt.title}
                          </h3>
                          <p className="text-[11px] text-slate-400">
                            {opt.tagline}
                          </p>
                        </div>
                        {errors.length === 0 && (
                          <span className="flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                            <CheckCircle2 className="h-3 w-3" />
                            Valid
                          </span>
                        )}
                      </div>

                      <MiniFloorPlanPreview
                        project={opt.project}
                        floorIndex={previewFloorIdx}
                      />

                      <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                        <div className="rounded bg-slate-900 px-2 py-1">
                          <div className="text-[10px] text-slate-400">
                            Footprint
                          </div>
                          <div className="font-semibold text-slate-100">
                            {opt.footprintLabel}
                          </div>
                        </div>
                        <div className="rounded bg-slate-900 px-2 py-1">
                          <div className="text-[10px] text-slate-400">
                            Built-Up
                          </div>
                          <div className="font-semibold text-slate-100">
                            {formatArea(opt.builtUpAreaSqM, u)}
                          </div>
                        </div>
                        <div className="rounded bg-slate-900 px-2 py-1">
                          <div className="text-[10px] text-slate-400">Rooms</div>
                          <div className="font-semibold text-slate-100">
                            {opt.project.rooms.length} zones
                          </div>
                        </div>
                      </div>

                      <ul className="space-y-0.5 text-[11px] text-slate-300">
                        {opt.highlights.map((h) => (
                          <li key={h}>• {h}</li>
                        ))}
                      </ul>
                    </div>

                    <button
                      onClick={() => handleChooseOption(opt)}
                      className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-sky-500 px-3 py-2 text-xs font-semibold text-slate-950 shadow hover:bg-sky-400"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Select & Open in 3D
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-800 bg-slate-950/60 px-5 py-3">
          <div className="text-[11px] text-slate-400">
            Plot: {formatArea(form.plotWidth * form.plotLength, u)} • Preliminary
            planning visualizations
          </div>
          <div className="flex items-center gap-2">
            {step === 'options' ? (
              <button
                onClick={() => setStep('requirements')}
                className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Edit Requirements
              </button>
            ) : (
              <>
                <button
                  onClick={onClose}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  onClick={handleGenerateOptions}
                  className="flex items-center gap-1.5 rounded-lg bg-sky-500 px-4 py-1.5 text-xs font-semibold text-slate-950 shadow hover:bg-sky-400"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Generate 4 Structure Options
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
