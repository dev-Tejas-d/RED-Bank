import express from 'express';
import cors from 'cors';
import donorsRouter from './routes/donors.js';
import requestsRouter from './routes/requests.js';
import rewardsRouter from './routes/rewards.js';
import devRouter from './routes/dev.js';

export function createApp() {
  const app = express();

  app.use(
    cors({
      origin: process.env.CLIENT_URL || 'http://localhost:5173',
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
