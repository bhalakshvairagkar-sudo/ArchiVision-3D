import {
  Box,
  CheckCircle2,
  Download,
  FileJson,
  Image as ImageIcon,
  Link2,
  Upload,
  X,
} from 'lucide-react';
import { type ChangeEvent, useRef, useState } from 'react';
import { renderFloorPlanPngBlob } from '@/engine/exporters/floorPlanExporter';
import {
  exportProjectToGlb,
  type GlbExportStats,
} from '@/engine/exporters/glbExporter';
import {
  parseImportedProjectJson,
  serializeProjectJson,
  slugifyFilename,
  triggerFileDownload,
} from '@/engine/exporters/jsonExporter';
import { buildShareUrl } from '@/engine/exporters/shareLink';
import type { GeneratedHouseGeometry } from '@/engine/geometry/types';
import { useProjectStore } from '@/store/useProjectStore';

interface ExportShareModalProps {
  open: boolean;
  geometry: GeneratedHouseGeometry;
  onClose: () => void;
}

export function ExportShareModal({
  open,
  geometry,
  onClose,
}: ExportShareModalProps) {
  const project = useProjectStore((s) => s.project);
  const applyGeneratedProject = useProjectStore((s) => s.applyGeneratedProject);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFloorId, setSelectedFloorId] = useState<string>(
    project.floors[0]?.id ?? 'floor-ground'
  );
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [glbStats, setGlbStats] = useState<GlbExportStats | null>(null);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const slug = slugifyFilename(project.name);

  const handleExportJson = () => {
    setError(null);
    const json = serializeProjectJson(project);
    triggerFileDownload(
      new Blob([json], { type: 'application/json' }),
      `${slug}.archivision.json`
    );
    setStatus(`Exported ${slug}.archivision.json (${json.length} bytes).`);
  };

  const handleImportJson = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    const raw = await file.text();
    const { project: imported, error: parseErr } = parseImportedProjectJson(raw);
    if (!imported) {
      setError(parseErr ?? 'Invalid project file.');
      return;
    }
    applyGeneratedProject(imported);
    setStatus(`Imported "${imported.name}" successfully.`);
  };

  const handleExportPng = async () => {
    setBusy(true);
    setError(null);
    try {
      const blob = await renderFloorPlanPngBlob(
        project,
        geometry,
        selectedFloorId
      );
      triggerFileDownload(blob, `${slug}-${selectedFloorId}-plan.png`);
      setStatus(`Exported 2D floor plan PNG (${(blob.size / 1024).toFixed(1)} KB).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PNG export failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleExportGlb = async () => {
    setBusy(true);
    setError(null);
    try {
      const { blob, stats } = await exportProjectToGlb(project);
      setGlbStats(stats);
      triggerFileDownload(blob, `${slug}.glb`);
      setStatus(
        `Verified & exported ${slug}.glb (${stats.meshCount} meshes, ${stats.triangleCount} triangles, ${(stats.byteLength / 1024).toFixed(1)} KB).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'GLB export failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyShareLink = async () => {
    setError(null);
    const shareUrl = buildShareUrl(project);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setStatus('Shareable project URL copied to clipboard.');
    } catch {
      window.history.replaceState(null, '', shareUrl);
      setStatus('Shareable URL applied to address bar (clipboard unavailable).');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Download className="h-4 w-4 text-sky-400" />
            <h2 className="text-sm font-bold text-white">
              Export & Share House Design
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 p-5 text-xs">
          {/* JSON Export / Import */}
          <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
            <div className="flex items-start gap-2.5">
              <FileJson className="mt-0.5 h-4 w-4 text-emerald-400" />
              <div>
                <div className="font-semibold text-white">
                  Project Schema JSON
                </div>
                <div className="text-[11px] text-slate-400">
                  Full house schema, rooms, materials, fixtures & transforms
                </div>
              </div>
            </div>
            <div className="flex gap-1.5">
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportJson}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 font-medium text-slate-200 hover:bg-slate-700"
              >
                <Upload className="h-3.5 w-3.5" />
                Import
              </button>
              <button
                onClick={handleExportJson}
                className="flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1.5 font-semibold text-slate-950 hover:bg-emerald-400"
              >
                <Download className="h-3.5 w-3.5" />
                JSON
              </button>
            </div>
          </div>

          {/* 2D Floor Plan Image */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
            <div className="flex items-start gap-2.5">
              <ImageIcon className="mt-0.5 h-4 w-4 text-sky-400" />
              <div>
                <div className="font-semibold text-white">
                  2D Floor Plan Blueprint (PNG)
                </div>
                <div className="text-[11px] text-slate-400">
                  1600×1100 dimensioned plan with rooms, openings, stairs & scale bar
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <select
                value={selectedFloorId}
                onChange={(e) => setSelectedFloorId(e.target.value)}
                className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-200"
              >
                {project.floors.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
              <button
                onClick={handleExportPng}
                disabled={busy}
                className="flex items-center gap-1 rounded-lg bg-sky-500 px-3 py-1.5 font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                PNG
              </button>
            </div>
          </div>

          {/* Verified GLB Export */}
          <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
            <div className="flex items-start gap-2.5">
              <Box className="mt-0.5 h-4 w-4 text-amber-400" />
              <div>
                <div className="font-semibold text-white">
                  Verified 3D Model (.glb)
                </div>
                <div className="text-[11px] text-slate-400">
                  Binary glTF 2.0 geometry + PBR materials verified before download
                </div>
                {glbStats && (
                  <div className="mt-1 flex items-center gap-1 text-[10px] text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" />
                    <span>
                      Verified: {glbStats.meshCount} meshes •{' '}
                      {glbStats.triangleCount} tris •{' '}
                      {(glbStats.byteLength / 1024).toFixed(1)} KB
                    </span>
                  </div>
                )}
              </div>
            </div>
            <button
              onClick={handleExportGlb}
              disabled={busy}
              className="flex items-center gap-1 rounded-lg bg-amber-400 px-3 py-1.5 font-semibold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              GLB
            </button>
          </div>

          {/* Share Link */}
          <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
            <div className="flex items-start gap-2.5">
              <Link2 className="mt-0.5 h-4 w-4 text-violet-400" />
              <div>
                <div className="font-semibold text-white">Shareable URL</div>
                <div className="text-[11px] text-slate-400">
                  Encodes this house design into a URL anyone can open directly
                </div>
              </div>
            </div>
            <button
              onClick={handleCopyShareLink}
              className="flex items-center gap-1 rounded-lg border border-violet-500/40 bg-violet-500/20 px-3 py-1.5 font-semibold text-violet-200 hover:bg-violet-500/30"
            >
              <Link2 className="h-3.5 w-3.5" />
              Copy Link
            </button>
          </div>

          {status && (
            <div className="rounded-lg bg-emerald-500/15 px-3 py-2 text-[11px] text-emerald-300">
              {status}
            </div>
          )}
          {error && (
            <div className="rounded-lg bg-rose-500/15 px-3 py-2 text-[11px] text-rose-300">
              {error}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
