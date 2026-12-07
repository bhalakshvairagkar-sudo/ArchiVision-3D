import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import projectRoutes from './routes/projectRoutes.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '../dist');
const INDEX_HTML = path.join(DIST_DIR, 'index.html');
const PORT = Number(process.env.PORT || 4000);
const app = express();

app.use(cors());
app.use(express.json({ limit: '5mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, storage: 'file-json', timestamp: new Date().toISOString() });
});

app.use('/api/projects', projectRoutes);

// Serve built Vite SPA & static GLB assets when dist/ is present (production / Render Web Service)
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api') && fs.existsSync(INDEX_HTML)) {
      res.sendFile(INDEX_HTML);
      return;
    }
    next();
  });
}

app.use((err, _req, res, _next) => {
  console.error('[ArchiVision Server Error]', err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`ArchiVision 3D listening on http://0.0.0.0:${PORT}`);
});
