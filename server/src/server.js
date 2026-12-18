import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { logger } from './config/logger.js';
import { createApp } from './app.js';

const app = createApp();
let server;

const startServer = async () => {
  await connectDatabase();

  server = app.listen(env.PORT, () => {
    logger.info(`Server running on http://localhost:${env.PORT}${env.API_PREFIX}`, {
      environment: env.NODE_ENV,
    });
  });
};

const shutdown = async (signal) => {
  logger.info(`Received ${signal}. Shutting down gracefully...`);
  if (server) {
    server.close(async () => {
      await disconnectDatabase();
      logger.info('HTTP server and database connections closed.');
      process.exit(0);
    });
  } else {
    await disconnectDatabase();
    process.exit(0);
  }
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

// When running on Vercel Serverless Functions, Vercel invokes the exported Express app directly.
if (!process.env.VERCEL) {
  startServer().catch((err) => {
    logger.error('Failed to start server.', { error: err.message });
    process.exit(1);
  });
}

export default app;
