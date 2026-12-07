import type { GeneratedHouseGeometry } from '@/engine/geometry/types';
import type { ProjectSchema } from '@/engine/schema/types';
import { formatArea, formatLength } from '@/utils/units';

/**
 * Renders a crisp high-resolution 2D architectural floor plan onto a canvas
 * directly from the ProjectSchema and GeneratedHouseGeometry, returning a PNG Blob.
 */
export async function renderFloorPlanPngBlob(
  project: ProjectSchema,
  geometry: GeneratedHouseGeometry,
  floorId?: string
): Promise<Blob> {
  const floor =
    (floorId ? project.floors.find((f) => f.id === floorId) : undefined) ??
    project.floors[0];

  const width = 1600;
  const height = 1100;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas context for PNG export.');
  }

  // Blueprint background
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, width, height);

  const margin = 110;
  const drawW = width - margin * 2;
  const drawH = height - margin * 2 - 60;
  const scale = Math.min(
    drawW / (project.plot.width + 2),
    drawH / (project.plot.length + 2)
  );
  const originX = width / 2;
  const originY = margin + drawH / 2 + 25;
  const px = (x: number) => originX + x * scale;
  const py = (z: number) => originY + z * scale;

  // Plot boundary & 1m grid
  const plotLeft = px(-project.plot.width / 2);
  const plotTop = py(-project.plot.length / 2);
  const plotPxW = project.plot.width * scale;
  const plotPxH = project.plot.length * scale;

  ctx.strokeStyle = 'rgba(148,163,184,0.12)';
  ctx.lineWidth = 1;
  for (
    let gx = Math.ceil(-project.plot.width / 2);
    gx <= Math.floor(project.plot.width / 2);
    gx++
  ) {
    ctx.beginPath();
    ctx.moveTo(px(gx), plotTop);
    ctx.lineTo(px(gx), plotTop + plotPxH);
    ctx.stroke();
  }
  for (
    let gz = Math.ceil(-project.plot.length / 2);
    gz <= Math.floor(project.plot.length / 2);
    gz++
  ) {
    ctx.beginPath();
    ctx.moveTo(plotLeft, py(gz));
    ctx.lineTo(plotLeft + plotPxW, py(gz));
    ctx.stroke();
  }

  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2;
  ctx.strokeRect(plotLeft, plotTop, plotPxW, plotPxH);
  ctx.setLineDash([]);

  // Rooms
  const floorRooms = project.rooms.filter((r) => r.floorId === floor.id);
  for (const room of floorRooms) {
    const rx = px(room.bounds.x);
    const ry = py(room.bounds.z);
    const rw = room.bounds.width * scale;
    const rh = room.bounds.depth * scale;

    ctx.fillStyle =
      room.category === 'balcony'
        ? 'rgba(203, 213, 225, 0.14)'
        : 'rgba(30, 41, 59, 0.85)';
    ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(rx, ry, rw, rh);

    ctx.fillStyle = '#f1f5f9';
    ctx.font = 'bold 18px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(room.name, rx + rw / 2, ry + rh / 2 - 4);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '14px Inter, system-ui, sans-serif';
    const area = room.bounds.width * room.bounds.depth;
    ctx.fillText(
      `${formatLength(room.bounds.width, project.units, 1)} × ${formatLength(
        room.bounds.depth,
        project.units,
        1
      )} (${formatArea(area, project.units)})`,
      rx + rw / 2,
      ry + rh / 2 + 18
    );
  }

  // Stairs
  for (const stair of project.stairs) {
    const dirLen = Math.hypot(stair.direction[0], stair.direction[1]) || 1;
    const ux = stair.direction[0] / dirLen;
    const uz = stair.direction[1] / dirLen;
    const angle = Math.atan2(uz, ux);

    ctx.save();
    ctx.translate(px(stair.start[0]), py(stair.start[1]));
    ctx.rotate(angle);
    ctx.fillStyle = 'rgba(217, 154, 91, 0.22)';
    ctx.strokeStyle = '#d99a5b';
    ctx.lineWidth = 2;
    ctx.fillRect(0, (-stair.width / 2) * scale, stair.totalRun * scale, stair.width * scale);
    ctx.strokeRect(0, (-stair.width / 2) * scale, stair.totalRun * scale, stair.width * scale);

    const stepRun = stair.totalRun / stair.stepCount;
    ctx.strokeStyle = 'rgba(241, 245, 249, 0.5)';
    ctx.lineWidth = 1;
    for (let i = 1; i < stair.stepCount; i++) {
      ctx.beginPath();
      ctx.moveTo(i * stepRun * scale, (-stair.width / 2) * scale);
      ctx.lineTo(i * stepRun * scale, (stair.width / 2) * scale);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Furniture footprints
  for (const item of project.furniture.filter((f) => f.floorId === floor.id)) {
    ctx.save();
    ctx.translate(px(item.position[0]), py(item.position[2]));
    ctx.rotate(-item.rotationY);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.5;
    ctx.fillRect(
      (-item.dimensions[0] / 2) * scale,
      (-item.dimensions[2] / 2) * scale,
      item.dimensions[0] * scale,
      item.dimensions[2] * scale
    );
    ctx.strokeRect(
      (-item.dimensions[0] / 2) * scale,
      (-item.dimensions[2] / 2) * scale,
      item.dimensions[0] * scale,
      item.dimensions[2] * scale
    );
    ctx.restore();
  }

  // Segmented walls
  for (const wb of geometry.boxes.filter(
    (b) => b.floorId === floor.id && b.role === 'wall'
  )) {
    ctx.save();
    ctx.translate(px(wb.center[0]), py(wb.center[2]));
    ctx.rotate(-wb.rotationY);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(
      (-wb.size[0] / 2) * scale,
      (-wb.size[2] / 2) * scale,
      wb.size[0] * scale,
      wb.size[2] * scale
    );
    ctx.restore();
  }

  // Windows & doors
  const floorWallIds = new Set(
    project.walls.filter((w) => w.floorId === floor.id).map((w) => w.id)
  );
  for (const op of project.openings.filter((o) => floorWallIds.has(o.wallId))) {
    const wall = project.walls.find((w) => w.id === op.wallId);
    if (!wall) continue;
    const dx = wall.end[0] - wall.start[0];
    const dz = wall.end[1] - wall.start[1];
    const len = Math.hypot(dx, dz) || 1;
    const cx = wall.start[0] + (dx / len) * op.offset;
    const cz = wall.start[1] + (dz / len) * op.offset;
    const angle = Math.atan2(dz, dx);

    ctx.save();
    ctx.translate(px(cx), py(cz));
    ctx.rotate(angle);
    if (op.kind === 'window') {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect((-op.width / 2) * scale, -4, op.width * scale, 8);
    } else if (op.kind === 'door') {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo((-op.width / 2) * scale, 0);
      ctx.lineTo((-op.width / 2) * scale, -op.width * 0.85 * scale);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Title block & scale bar
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 26px Inter, system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`ARCHIVISION 3D — ${project.name}`, 56, 54);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '16px Inter, system-ui, sans-serif';
  ctx.fillText(
    `${floor.name} • Plot: ${formatLength(
      project.plot.width,
      project.units,
      1
    )} × ${formatLength(project.plot.length, project.units, 1)} • Elevation: ${formatLength(
      floor.elevation,
      project.units
    )}`,
    56,
    82
  );

  // Scale bar (2 metres)
  const barPx = 2 * scale;
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(56, height - 42);
  ctx.lineTo(56 + barPx, height - 42);
  ctx.stroke();
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '14px Inter, system-ui, sans-serif';
  ctx.fillText(`Scale: ${formatLength(2, project.units, 1)}`, 56, height - 52);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#64748b';
  ctx.fillText(
    'Preliminary Visualization Only — Not a Certified Construction Document',
    width - 56,
    height - 42
  );

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to encode floor plan PNG.'));
    }, 'image/png');
  });
}
