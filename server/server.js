// Local Server entrypoint - MongoDB Atlas
import app from './app.js';
import { connectdb } from './config/database.js';
import { dbStore } from './config/db.js';

const port = Number(process.env.PORT) || 2004;

// Prevent unexpected socket aborts or rejections from terminating the process
process.on('uncaughtException', (err) => {
  console.error('[Server Uncaught Exception]', err.message);
});
process.on('unhandledRejection', (reason) => {
  console.error('[Server Unhandled Rejection]', reason?.message || reason);
});

if (!process.env.VERCEL) {
  // Connect to MongoDB Atlas for local development
  connectdb().catch((err) => console.warn('Local MongoDB notice:', err.message));
  dbStore.connect(process.env.MONGO_URI || process.env.MONGODB_URI).catch((err) => console.warn('Local dbStore notice:', err.message));

  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`✨ Nilaviee Studio API & CRM running on http://127.0.0.1:${port}`);
    console.log(`📡 Health check available at http://127.0.0.1:${port}/api/health`);
  });

  // Keep-alive timeouts prevent ECONNRESET race conditions with Vite proxy & browsers
  server.keepAliveTimeout = 65000;
  server.headersTimeout = 66000;
}

export default app;
