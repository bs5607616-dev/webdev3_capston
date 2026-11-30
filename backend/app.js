import express from 'express';
import corsMiddleware from './middleware/cors.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/authRoutes.js';
import donorRoutes from './routes/donorRoutes.js';
import requestRoutes from './routes/requestRoutes.js';
import responseRoutes from './routes/responseRoutes.js';
import statsRoutes from './routes/statsRoutes.js';
import adminRoutes from './routes/adminRoutes.js';

const app = express();

app.use(corsMiddleware);
app.use(express.json({ limit: '10kb' }));

app.get('/api/health', (_req, res) => {
  res.json({ success: true, service: 'LifeLink API', time: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/donors', donorRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/responses', responseRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/admin', adminRoutes);

// Must stay last: 404 handler, then the centralised error handler
app.use(notFound);
app.use(errorHandler);

export default app;
