import {
  createOrSaveProject,
  deleteProject,
  duplicateProject,
  getProjectById,
  listProjects,
  renameProject,
} from '../services/projectStore.mjs';

function validateProjectPayload(body) {
  if (!body || typeof body !== 'object') return 'Missing JSON project payload.';
  if (typeof body.name !== 'string' || !body.name.trim()) {
    return 'Project name is required.';
  }
  if (!Array.isArray(body.floors) || !Array.isArray(body.walls) || !Array.isArray(body.rooms)) {
    return 'Project schema must contain floors, walls, and rooms arrays.';
  }
  return null;
}

export async function handleListProjects(_req, res, next) {
  try {
    const items = await listProjects();
    res.json({ projects: items });
  } catch (err) {
    next(err);
  }
}

export async function handleGetProject(req, res, next) {
  try {
    const record = await getProjectById(req.params.id);
    if (!record) {
      return res.status(404).json({ error: 'Project not found.' });
    }
    res.json({ project: record.current, revisions: record.revisions });
  } catch (err) {
    next(err);
  }
}

export async function handleSaveProject(req, res, next) {
  try {
    const payload = req.body?.project ?? req.body;
    const note = typeof req.body?.note === 'string' ? req.body.note : 'Saved revision';
    const errMsg = validateProjectPayload(payload);
    if (errMsg) {
      return res.status(400).json({ error: errMsg });
    }
    const record = await createOrSaveProject(payload, note);
    res.status(201).json({
      project: record.current,
      revisions: record.revisions,
    });
  } catch (err) {
    next(err);
  }
}

export async function handleRenameProject(req, res, next) {
  try {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (!name) {
      return res.status(400).json({ error: 'Valid name is required.' });
    }
    const updated = await renameProject(req.params.id, name);
    if (!updated) {
      return res.status(404).json({ error: 'Project not found.' });
    }
    res.json({ project: updated.current, revisions: updated.revisions });
  } catch (err) {
    next(err);
  }
}

export async function handleDuplicateProject(req, res, next) {
  try {
    const copy = await duplicateProject(req.params.id);
    if (!copy) {
      return res.status(404).json({ error: 'Project not found.' });
    }
    res.status(201).json({ project: copy.current, revisions: copy.revisions });
  } catch (err) {
    next(err);
  }
}

export async function handleDeleteProject(req, res, next) {
  try {
    const removed = await deleteProject(req.params.id);
    if (!removed) {
      return res.status(404).json({ error: 'Project not found.' });
    }
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
}
