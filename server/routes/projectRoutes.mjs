import { Router } from 'express';
import {
  handleDeleteProject,
  handleDuplicateProject,
  handleGetProject,
  handleListProjects,
  handleRenameProject,
  handleSaveProject,
} from '../controllers/projectController.mjs';

const router = Router();

router.get('/', handleListProjects);
router.get('/:id', handleGetProject);
router.post('/', handleSaveProject);
router.put('/:id', handleSaveProject);
router.patch('/:id/rename', handleRenameProject);
router.post('/:id/duplicate', handleDuplicateProject);
router.delete('/:id', handleDeleteProject);

export default router;
