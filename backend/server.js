import http from 'http';
import config from './config/env.js'; // loads .env first
import connectDB from './config/db.js';
import { initSocket } from './config/socket.js';
import app from './app.js';

const start = async () => {
  await connectDB();

  const server = http.createServer(app);
  const io = initSocket(server);
  app.set('io', io); // controllers reach Socket.IO through req.app.get('io')

  server.listen(config.port, () => {
    console.log(`LifeLink API running on port ${config.port} (${config.nodeEnv})`);
  });
};

start();
