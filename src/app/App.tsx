import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Compass,
  Download,
  FolderOpen,
  Redo2,
  Sparkles,
  Undo2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { BottomControlsBar } from '@/components/panels/BottomControlsBar';
import { ExportShareModal } from '@/components/panels/ExportShareModal';
import { HouseGeneratorModal } from '@/components/panels/HouseGeneratorModal';
import { LeftBrowserPanel } from '@/components/panels/LeftBrowserPanel';
import { ProjectsModal } from '@/components/panels/ProjectsModal';
import { RightInspectorPanel } from '@/components/panels/RightInspectorPanel';
import { FloorPlan2D } from '@/components/plan2d/FloorPlan2D';
import { SceneViewport } from '@/components/viewport/SceneViewport';
import { WalkthroughHUD } from '@/components/walkthrough/WalkthroughHUD';
import { extractSharedProjectFromUrl } from '@/engine/exporters/shareLink';
import { buildHouseGeometry } from '@/engine/geometry/houseBuilder';
import { validateProjectSchema } from '@/engine/schema/validate';
import { CostEstimatorModal } from '@/features/cost-estimator/CostEstimatorModal';
import { useProjectStore } from '@/store/useProjectStore';

export function App() {
  const [generatorOpen, setGeneratorOpen] = useState(false);
  const [projectsOpen, setProjectsOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [costOpen, setCostOpen] = useState(false);

  const project = useProjectStore((s) => s.project);
  const viewMode = useProjectStore((s) => s.viewMode);
  const fpsEstimate = useProjectStore((s) => s.fpsEstimate);
  const canUndo = useProjectStore((s) => s.past.length > 0);
  const canRedo = useProjectStore((s) => s.future.length > 0);
  const undo = useProjectStore((s) => s.undo);
  const redo = useProjectStore((s) => s.redo);
  const applyGeneratedProject = useProjectStore((s) => s.applyGeneratedProject);

  const geometry = useMemo(() => buildHouseGeometry(project), [project]);
  const issues = useMemo(() => validateProjectSchema(project), [project]);
  const errorCount = issues.filter((i) => i.severity === 'error').length;

  const isWalkthrough = viewMode === 'walkthrough';

  // Load shared design if ?share= query param is present
  useEffect(() => {
    const shared = extractSharedProjectFromUrl();
    if (shared) {
      applyGeneratedProject(shared);
      const cleanUrl = new URL(window.location.href);
      cleanUrl.searchParams.delete('share');
      window.history.replaceState(null, '', cleanUrl.toString());
    }
    // Run once on startup
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keyboard shortcuts for Undo (Ctrl+Z) / Redo (Ctrl+Y / Ctrl+Shift+Z)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isWalkthrough) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isWalkthrough, undo, redo]);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-slate-950 text-slate-100">
      {/* Top Studio Header */}
      <header className="flex h-11 shrink-0 items-center justify-between border-b border-slate-800 bg-slate-950 px-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-sky-500/15 text-sky-400 ring-1 ring-sky-500/30">
            <Compass className="h-4 w-4" />
          </div>
          <div>
            <span className="text-sm font-bold tracking-tight text-white">
              ARCHIVISION 3D
            </span>
            <span className="ml-2 hidden text-xs text-slate-400 md:inline">
              Architectural Studio & First-Person Simulation
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs">
          {!isWalkthrough && (
            <>
              <div className="flex items-center gap-0.5 rounded-lg border border-slate-800 bg-slate-900 p-0.5">
                <button
                  onClick={undo}
                  disabled={!canUndo}
                  title="Undo (Ctrl+Z)"
                  className="rounded p-1 text-slate-300 hover:bg-slate-800 disabled:opacity-30"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={redo}
                  disabled={!canRedo}
                  title="Redo (Ctrl+Y)"
                  className="rounded p-1 text-slate-300 hover:bg-slate-800 disabled:opacity-30"
                >
                  <Redo2 className="h-3.5 w-3.5" />
                </button>
              </div>

              <button
                onClick={() => setGeneratorOpen(true)}
                className="flex items-center gap-1.5 rounded-lg bg-sky-500 px-2.5 py-1 font-semibold text-slate-950 shadow hover:bg-sky-400"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Generate House</span>
              </button>

              <button
                onClick={() => setProjectsOpen(true)}
                className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 font-medium text-slate-200 hover:bg-slate-800"
              >
                <FolderOpen className="h-3.5 w-3.5 text-sky-400" />
                <span>Projects</span>
              </button>

              <button
                onClick={() => setExportOpen(true)}
                className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 font-medium text-slate-200 hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5 text-emerald-400" />
                <span>Export</span>
              </button>

              <button
                onClick={() => setCostOpen(true)}
                className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 font-medium text-slate-200 hover:bg-slate-800"
              >
                <Calculator className="h-3.5 w-3.5 text-amber-400" />
                <span className="hidden md:inline">Cost</span>
              </button>
            </>
          )}

          <div
            className={`flex items-center gap-1.5 rounded-full px-2.5 py-0.5 ${
              errorCount === 0
                ? 'bg-emerald-500/10 text-emerald-300'
                : 'bg-rose-500/15 text-rose-300'
            }`}
            title={
              issues.length === 0
                ? 'All schema checks passed'
                : issues.map((i) => i.message).join('\n')
            }
          >
            {errorCount === 0 ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Schema Valid</span>
              </>
            ) : (
              <>
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>{errorCount} Error(s)</span>
              </>
            )}
          </div>

          <div className="hidden rounded-full bg-slate-900 px-2.5 py-0.5 text-slate-300 sm:block">
            {fpsEstimate} FPS
          </div>
        </div>
      </header>

      {/* Main Studio Workspace */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {!isWalkthrough && <LeftBrowserPanel />}

        <main className="relative min-w-0 flex-1 overflow-hidden bg-slate-900">
          {viewMode === 'plan2d' ? (
            <FloorPlan2D geometry={geometry} />
          ) : (
            <SceneViewport geometry={geometry} />
          )}

          {!isWalkthrough && viewMode !== 'plan2d' && (
            <div className="pointer-events-none absolute top-3 left-3 rounded-lg border border-slate-700/70 bg-slate-950/75 px-3 py-1.5 text-[11px] text-slate-300 backdrop-blur">
              {viewMode === 'dollhouse'
                ? 'Dollhouse Cutaway • Roof hidden • Orbit: Left-drag • Pan: Right-drag'
                : '3D Studio • Orbit: Left-drag • Pan: Right-drag • Zoom: Scroll • Click object to inspect'}
            </div>
          )}

          <WalkthroughHUD geometry={geometry} />
        </main>

        {!isWalkthrough && <RightInspectorPanel />}
      </div>

      {/* Bottom Mode & Environment Controls */}
      <BottomControlsBar />

      <HouseGeneratorModal
        open={generatorOpen}
        onClose={() => setGeneratorOpen(false)}
      />

      <ProjectsModal
        open={projectsOpen}
        onClose={() => setProjectsOpen(false)}
      />

      <ExportShareModal
        open={exportOpen}
        geometry={geometry}
        onClose={() => setExportOpen(false)}
      />

      <CostEstimatorModal
        open={costOpen}
        onClose={() => setCostOpen(false)}
      />
    </div>
  );
}
