import type { ProjectSchema } from '@/engine/schema/types';

export interface SavedProjectSummary {
  id: string;
  name: string;
  description: string;
  floorCount: number;
  roomCount: number;
  plotWidth: number;
  plotLength: number;
  units: 'm' | 'ft';
  updatedAt: string;
  revisionCount: number;
}

export interface ProjectRevisionEntry {
  revisionNumber: number;
  savedAt: string;
  note: string;
  snapshot: ProjectSchema;
}

export interface ProjectLibraryResponse {
  source: 'api' | 'local';
  projects: SavedProjectSummary[];
}

const LOCAL_LIBRARY_KEY = 'archivision3d_saved_projects_v1';

interface LocalRecord {
  id: string;
  updatedAt: string;
  current: ProjectSchema;
  revisions: ProjectRevisionEntry[];
}

function readLocalRecords(): LocalRecord[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_LIBRARY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as LocalRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalRecords(records: LocalRecord[]): void {
  try {
    window.localStorage.setItem(LOCAL_LIBRARY_KEY, JSON.stringify(records));
  } catch {
    // ignore storage errors
  }
}

function summarizeLocal(rec: LocalRecord): SavedProjectSummary {
  const p = rec.current;
  return {
    id: rec.id,
    name: p.name,
    description: p.description ?? '',
    floorCount: p.floors?.length ?? 0,
    roomCount: p.rooms?.length ?? 0,
    plotWidth: p.plot?.width ?? 0,
    plotLength: p.plot?.length ?? 0,
    units: p.units ?? 'm',
    updatedAt: rec.updatedAt,
    revisionCount: rec.revisions?.length ?? 1,
  };
}

async function fetchWithTimeout(
  url: string,
  options?: RequestInit,
  timeoutMs = 2500
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function listSavedProjects(): Promise<ProjectLibraryResponse> {
  try {
    const res = await fetchWithTimeout('/api/projects');
    if (res.ok) {
      const data = (await res.json()) as { projects: SavedProjectSummary[] };
      return { source: 'api', projects: data.projects ?? [] };
    }
  } catch {
    // Fallback to browser local library
  }
  const locals = readLocalRecords()
    .map(summarizeLocal)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return { source: 'local', projects: locals };
}

export async function saveProjectToLibrary(
  project: ProjectSchema,
  note = 'Saved revision'
): Promise<{
  source: 'api' | 'local';
  project: ProjectSchema;
  revisions: ProjectRevisionEntry[];
}> {
  try {
    const res = await fetchWithTimeout('/api/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ project, note }),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        project: ProjectSchema;
        revisions: ProjectRevisionEntry[];
      };
      return { source: 'api', ...data };
    }
  } catch {
    // Fallback to browser local library
  }

  const now = new Date().toISOString();
  const normalized: ProjectSchema = { ...project, updatedAt: now };
  const records = readLocalRecords();
  const idx = records.findIndex((r) => r.id === normalized.id);
  let savedRecord: LocalRecord;

  if (idx >= 0) {
    const existing = records[idx];
    const nextRev = existing.revisions.length + 1;
    savedRecord = {
      id: normalized.id,
      updatedAt: now,
      current: normalized,
      revisions: [
        ...existing.revisions.slice(-9),
        { revisionNumber: nextRev, savedAt: now, note, snapshot: normalized },
      ],
    };
    records[idx] = savedRecord;
  } else {
    savedRecord = {
      id: normalized.id,
      updatedAt: now,
      current: normalized,
      revisions: [
        { revisionNumber: 1, savedAt: now, note, snapshot: normalized },
      ],
    };
    records.push(savedRecord);
  }
  writeLocalRecords(records);
  return {
    source: 'local',
    project: savedRecord.current,
    revisions: savedRecord.revisions,
  };
}

export async function loadProjectFromLibrary(id: string): Promise<{
  source: 'api' | 'local';
  project: ProjectSchema;
  revisions: ProjectRevisionEntry[];
} | null> {
  try {
    const res = await fetchWithTimeout(`/api/projects/${encodeURIComponent(id)}`);
    if (res.ok) {
      const data = (await res.json()) as {
        project: ProjectSchema;
        revisions: ProjectRevisionEntry[];
      };
      return { source: 'api', ...data };
    }
  } catch {
    // fallback
  }

  const rec = readLocalRecords().find((r) => r.id === id);
  if (!rec) return null;
  return { source: 'local', project: rec.current, revisions: rec.revisions };
}

export async function renameProjectInLibrary(
  id: string,
  name: string
): Promise<boolean> {
  try {
    const res = await fetchWithTimeout(
      `/api/projects/${encodeURIComponent(id)}/rename`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      }
    );
    if (res.ok) return true;
  } catch {
    // fallback
  }

  const records = readLocalRecords();
  const idx = records.findIndex((r) => r.id === id);
  if (idx < 0) return false;
  const now = new Date().toISOString();
  records[idx].current = { ...records[idx].current, name, updatedAt: now };
  records[idx].updatedAt = now;
  writeLocalRecords(records);
  return true;
}

export async function duplicateProjectInLibrary(
  id: string
): Promise<ProjectSchema | null> {
  try {
    const res = await fetchWithTimeout(
      `/api/projects/${encodeURIComponent(id)}/duplicate`,
      { method: 'POST' }
    );
    if (res.ok) {
      const data = (await res.json()) as { project: ProjectSchema };
      return data.project;
    }
  } catch {
    // fallback
  }

  const records = readLocalRecords();
  const src = records.find((r) => r.id === id);
  if (!src) return null;
  const now = new Date().toISOString();
  const newId = `proj-${Date.now().toString(36)}`;
  const copy: ProjectSchema = {
    ...structuredClone(src.current),
    id: newId,
    name: `${src.current.name} (Copy)`,
    updatedAt: now,
  };
  records.push({
    id: newId,
    updatedAt: now,
    current: copy,
    revisions: [
      { revisionNumber: 1, savedAt: now, note: 'Duplicated', snapshot: copy },
    ],
  });
  writeLocalRecords(records);
  return copy;
}

export async function deleteProjectInLibrary(id: string): Promise<boolean> {
  try {
    const res = await fetchWithTimeout(
      `/api/projects/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
    if (res.ok) return true;
  } catch {
    // fallback
  }

  const records = readLocalRecords();
  const next = records.filter((r) => r.id !== id);
  if (next.length === records.length) return false;
  writeLocalRecords(next);
  return true;
}
