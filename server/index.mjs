import cors from 'cors';
import express from 'express';
import projectRoutes from './routes/projectRoutes.mjs';

const PORT = Number(process.env.PORT || 4000);
const app = express();

app.use(cors());
app.use(express.json({ limit: '5mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, storage: 'file-json', timestamp: new Date().toISOString() });
});

app.use('/api/projects', projectRoutes);

app.use((err, _req, res, _next) => {
  console.error('[ArchiVision Server Error]', err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`ArchiVision 3D API listening on http://localhost:${PORT}`);
});
