import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import donorsRouter from './routes/donors.js';
import requestsRouter from './routes/requests.js';
import rewardsRouter from './routes/rewards.js';
import devRouter from './routes/dev.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLIENT_DIST_DIR = path.resolve(__dirname, '../../client/dist');
const CLIENT_INDEX_HTML = path.join(CLIENT_DIST_DIR, 'index.html');

export function createApp() {
  const app = express();

  const allowedOrigin =
    process.env.CLIENT_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:5173';

  app.use(
    cors({
      origin: allowedOrigin,
      credentials: false,
    })
  );
  app.use(express.json());

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', service: 'redBank API' });
  });

  app.use('/api/donors', donorsRouter);
  app.use('/api/requests', requestsRouter);
  app.use('/api/rewards', rewardsRouter);
  app.use('/api/dev', devRouter);

  app.use('/api/*', (req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Serve built React frontend in single-server production mode
  if (process.env.NODE_ENV !== 'test' && fs.existsSync(CLIENT_INDEX_HTML)) {
    app.use(express.static(CLIENT_DIST_DIR));
    app.get('*', (req, res) => {
      res.sendFile(CLIENT_INDEX_HTML);
    });
  }

  // Error handler
  app.use((err, req, res, _next) => {
    console.error('[API Error]', err);
    const status = err.status || 500;
    res.status(status).json({
      error: err.message || 'Internal server error',
    });
  });

  return app;
}
