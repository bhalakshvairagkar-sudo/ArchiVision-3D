import {
  parseImportedProjectJson,
  serializeProjectJson,
} from '@/engine/exporters/jsonExporter';
import type { ProjectSchema } from '@/engine/schema/types';

function toBase64Utf8(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Utf8(b64url: string): string {
  const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function buildShareUrl(project: ProjectSchema): string {
  const encoded = toBase64Utf8(serializeProjectJson(project));
  const url = new URL(window.location.href);
  url.searchParams.set('share', encoded);
  return url.toString();
}

export function extractSharedProjectFromUrl(): ProjectSchema | null {
  try {
    const url = new URL(window.location.href);
    const payload = url.searchParams.get('share');
    if (!payload) return null;
    const json = fromBase64Utf8(payload);
    const { project } = parseImportedProjectJson(json);
    return project;
  } catch {
    return null;
  }
}
