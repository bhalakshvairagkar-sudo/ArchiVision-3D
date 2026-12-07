import type { ProjectSchema } from '@/engine/schema/types';
import { validateProjectSchema } from '@/engine/schema/validate';

export interface ProjectExportEnvelope {
  format: 'archivision-3d-project';
  schemaVersion: number;
  exportedAt: string;
  project: ProjectSchema;
}

export function serializeProjectJson(project: ProjectSchema): string {
  const envelope: ProjectExportEnvelope = {
    format: 'archivision-3d-project',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    project,
  };
  return JSON.stringify(envelope, null, 2);
}

export function parseImportedProjectJson(raw: string): {
  project: ProjectSchema | null;
  error?: string;
} {
  try {
    const parsed = JSON.parse(raw) as Partial<ProjectExportEnvelope> | ProjectSchema;
    const candidate: ProjectSchema =
      'format' in parsed &&
      parsed.format === 'archivision-3d-project' &&
      parsed.project
        ? parsed.project
        : (parsed as ProjectSchema);

    if (
      !candidate ||
      typeof candidate.name !== 'string' ||
      !Array.isArray(candidate.floors) ||
      !Array.isArray(candidate.walls) ||
      !Array.isArray(candidate.rooms)
    ) {
      return { project: null, error: 'Invalid ArchiVision project JSON structure.' };
    }

    const normalized: ProjectSchema = {
      ...candidate,
      fixtures: Array.isArray(candidate.fixtures) ? candidate.fixtures : [],
      furniture: Array.isArray(candidate.furniture) ? candidate.furniture : [],
      exterior: Array.isArray(candidate.exterior) ? candidate.exterior : [],
      stairs: Array.isArray(candidate.stairs) ? candidate.stairs : [],
      openings: Array.isArray(candidate.openings) ? candidate.openings : [],
    };

    const issues = validateProjectSchema(normalized);
    const errors = issues.filter((i) => i.severity === 'error');
    if (errors.length > 0) {
      return {
        project: null,
        error: `Schema validation failed: ${errors[0].message}`,
      };
    }

    return { project: normalized };
  } catch (err) {
    return {
      project: null,
      error: err instanceof Error ? err.message : 'Failed to parse JSON file.',
    };
  }
}

export function triggerFileDownload(
  blob: Blob,
  filename: string
): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function slugifyFilename(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'archivision-project'
  );
}
