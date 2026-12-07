import {
  Check,
  Copy,
  Database,
  FolderOpen,
  HardDrive,
  Pencil,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  deleteProjectInLibrary,
  duplicateProjectInLibrary,
  listSavedProjects,
  loadProjectFromLibrary,
  renameProjectInLibrary,
  type SavedProjectSummary,
  saveProjectToLibrary,
} from '@/services/projectApi';
import { useProjectStore } from '@/store/useProjectStore';

interface ProjectsModalProps {
  open: boolean;
  onClose: () => void;
}

export function ProjectsModal({ open, onClose }: ProjectsModalProps) {
  const project = useProjectStore((s) => s.project);
  const applyGeneratedProject = useProjectStore((s) => s.applyGeneratedProject);

  const [items, setItems] = useState<SavedProjectSummary[]>([]);
  const [source, setSource] = useState<'api' | 'local'>('api');
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [saveNote, setSaveNote] = useState('Design checkpoint');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listSavedProjects();
      setItems(res.projects);
      setSource(res.source);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      setStatusMsg(null);
      refresh();
    }
  }, [open, refresh]);

  if (!open) return null;

  const handleSaveCurrent = async (asNewCopy = false) => {
    setLoading(true);
    try {
      const payload = asNewCopy
        ? {
            ...project,
            id: `proj-${Date.now().toString(36)}`,
            name: `${project.name} (Saved Copy)`,
          }
        : project;
      const res = await saveProjectToLibrary(payload, saveNote || 'Saved revision');
      setSource(res.source);
      if (asNewCopy) {
        applyGeneratedProject(res.project);
      }
      setStatusMsg(
        `Saved "${res.project.name}" (Rev ${res.revisions.length}) via ${
          res.source === 'api' ? 'Express API' : 'Local Storage'
        }.`
      );
      await refresh();
    } finally {
      setLoading(false);
    }
  };

  const handleLoad = async (id: string) => {
    setLoading(true);
    try {
      const res = await loadProjectFromLibrary(id);
      if (res) {
        applyGeneratedProject(res.project);
        setStatusMsg(`Loaded "${res.project.name}".`);
        onClose();
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRenameSubmit = async (id: string) => {
    if (!renameText.trim()) return;
    await renameProjectInLibrary(id, renameText.trim());
    if (id === project.id) {
      applyGeneratedProject({ ...project, name: renameText.trim() });
    }
    setRenamingId(null);
    await refresh();
  };

  const handleDuplicate = async (id: string) => {
    const copy = await duplicateProjectInLibrary(id);
    if (copy) {
      setStatusMsg(`Duplicated "${copy.name}".`);
      await refresh();
    }
  };

  const handleDelete = async (id: string) => {
    await deleteProjectInLibrary(id);
    setStatusMsg('Project deleted.');
    await refresh();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <FolderOpen className="h-4 w-4 text-sky-400" />
            <div>
              <h2 className="text-sm font-bold text-white">
                Saved Projects & Revisions
              </h2>
              <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-400">
                {source === 'api' ? (
                  <>
                    <Database className="h-3 w-3 text-emerald-400" />
                    <span className="text-emerald-300">
                      Connected to Express Persistence API
                    </span>
                  </>
                ) : (
                  <>
                    <HardDrive className="h-3 w-3 text-amber-400" />
                    <span className="text-amber-300">
                      Local Browser Storage Fallback (API offline)
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Save current */}
        <div className="border-b border-slate-800 bg-slate-950/50 p-4 text-xs">
          <div className="mb-2 font-semibold text-slate-200">
            Active Project: <span className="text-sky-300">{project.name}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={saveNote}
              onChange={(e) => setSaveNote(e.target.value)}
              placeholder="Revision note..."
              className="min-w-[180px] flex-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
            />
            <button
              onClick={() => handleSaveCurrent(false)}
              disabled={loading}
              className="flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              Save Revision
            </button>
            <button
              onClick={() => handleSaveCurrent(true)}
              disabled={loading}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-50"
            >
              <Copy className="h-3.5 w-3.5" />
              Save as Copy
            </button>
          </div>
          {statusMsg && (
            <div className="mt-2 rounded bg-emerald-500/15 px-2.5 py-1 text-[11px] text-emerald-300">
              {statusMsg}
            </div>
          )}
        </div>

        {/* List */}
        <div className="flex-1 space-y-2 overflow-y-auto p-4 text-xs">
          {items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-700 p-6 text-center text-slate-400">
              No saved projects yet. Click <strong>Save Revision</strong> above to
              persist your current house design.
            </div>
          ) : (
            items.map((item) => {
              const isCurrent = item.id === project.id;
              return (
                <div
                  key={item.id}
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 ${
                    isCurrent
                      ? 'border-sky-500/50 bg-sky-500/10'
                      : 'border-slate-800 bg-slate-950/60'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    {renamingId === item.id ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={renameText}
                          onChange={(e) => setRenameText(e.target.value)}
                          className="rounded border border-slate-600 bg-slate-900 px-2 py-0.5 text-slate-100"
                        />
                        <button
                          onClick={() => handleRenameSubmit(item.id)}
                          className="rounded bg-emerald-500 p-1 text-slate-950"
                        >
                          <Check className="h-3 w-3" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <span className="truncate font-semibold text-white">
                          {item.name}
                        </span>
                        {isCurrent && (
                          <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300">
                            Active
                          </span>
                        )}
                      </div>
                    )}
                    <div className="mt-1 text-[11px] text-slate-400">
                      {item.floorCount} floor(s) • {item.roomCount} rooms •{' '}
                      {item.plotWidth}m × {item.plotLength}m • Rev{' '}
                      {item.revisionCount} •{' '}
                      {new Date(item.updatedAt).toLocaleString()}
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleLoad(item.id)}
                      className="rounded-md bg-sky-500/20 px-2.5 py-1 font-semibold text-sky-300 hover:bg-sky-500 hover:text-slate-950"
                    >
                      Load
                    </button>
                    <button
                      onClick={() => {
                        setRenamingId(item.id);
                        setRenameText(item.name);
                      }}
                      title="Rename"
                      className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => handleDuplicate(item.id)}
                      title="Duplicate"
                      className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(item.id)}
                      title="Delete"
                      className="rounded-md p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
