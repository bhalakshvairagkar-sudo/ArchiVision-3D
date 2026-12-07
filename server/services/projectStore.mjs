import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(__dirname, '../data');
const DATA_FILE = path.join(DATA_DIR, 'projects.json');

async function readStore() {
  try {
    const raw = await fs.readFile(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed.projects) ? parsed.projects : [];
  } catch {
    return [];
  }
}

async function writeStore(projects) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(DATA_FILE, JSON.stringify({ projects }, null, 2), 'utf8');
}

function summarize(record) {
  const p = record.current;
  return {
    id: record.id,
    name: p.name,
    description: p.description ?? '',
    floorCount: Array.isArray(p.floors) ? p.floors.length : 0,
    roomCount: Array.isArray(p.rooms) ? p.rooms.length : 0,
    plotWidth: p.plot?.width ?? 0,
    plotLength: p.plot?.length ?? 0,
    units: p.units ?? 'm',
    updatedAt: record.updatedAt,
    revisionCount: record.revisions.length,
  };
}

export async function listProjects() {
  const projects = await readStore();
  return projects
    .map(summarize)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getProjectById(id) {
  const projects = await readStore();
  return projects.find((p) => p.id === id) ?? null;
}

export async function createOrSaveProject(schema, note = 'Saved revision') {
  const projects = await readStore();
  const now = new Date().toISOString();
  const id = schema.id || `proj-${Date.now().toString(36)}`;
  const normalized = { ...schema, id, updatedAt: now };

  const existingIdx = projects.findIndex((p) => p.id === id);
  if (existingIdx >= 0) {
    const existing = projects[existingIdx];
    const nextRev = existing.revisions.length + 1;
    const updatedRecord = {
      id,
      updatedAt: now,
      current: normalized,
      revisions: [
        ...existing.revisions.slice(-9),
        { revisionNumber: nextRev, savedAt: now, note, snapshot: normalized },
      ],
    };
    projects[existingIdx] = updatedRecord;
    await writeStore(projects);
    return updatedRecord;
  }

  const createdRecord = {
    id,
    updatedAt: now,
    current: normalized,
    revisions: [{ revisionNumber: 1, savedAt: now, note, snapshot: normalized }],
  };
  projects.push(createdRecord);
  await writeStore(projects);
  return createdRecord;
}

export async function renameProject(id, newName) {
  const projects = await readStore();
  const idx = projects.findIndex((p) => p.id === id);
  if (idx < 0) return null;
  const now = new Date().toISOString();
  projects[idx].current = {
    ...projects[idx].current,
    name: newName,
    updatedAt: now,
  };
  projects[idx].updatedAt = now;
  await writeStore(projects);
  return projects[idx];
}

export async function duplicateProject(id) {
  const projects = await readStore();
  const source = projects.find((p) => p.id === id);
  if (!source) return null;
  const now = new Date().toISOString();
  const newId = `proj-${Date.now().toString(36)}`;
  const copySchema = {
    ...structuredClone(source.current),
    id: newId,
    name: `${source.current.name} (Copy)`,
    updatedAt: now,
  };
  const copyRecord = {
    id: newId,
    updatedAt: now,
    current: copySchema,
    revisions: [
      {
        revisionNumber: 1,
        savedAt: now,
        note: `Duplicated from ${source.current.name}`,
        snapshot: copySchema,
      },
    ],
  };
  projects.push(copyRecord);
  await writeStore(projects);
  return copyRecord;
}

export async function deleteProject(id) {
  const projects = await readStore();
  const next = projects.filter((p) => p.id !== id);
  if (next.length === projects.length) return false;
  await writeStore(next);
  return true;
}
