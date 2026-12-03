import { getEnv } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { logger } from './config/logger.js';
import { createApp } from './app.js';

async function startServer() {
  const env = getEnv();

  await connectDB(env.ACTIVE_MONGODB_URI);

  const app = createApp(env);
  const server = app.listen(env.PORT, () => {
    logger.info(
      { port: env.PORT, nodeEnv: env.NODE_ENV, timezone: env.VENUE_TIMEZONE },
      'Gaming Zone API server listening'
    );
  });

  const shutdown = async (signal) => {
    logger.info({ signal }, 'Shutdown signal received');
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((err) => {
  logger.fatal({ errName: err?.name, errMessage: err?.message }, 'Failed to start server');
  process.exit(1);
});
