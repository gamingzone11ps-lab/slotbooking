import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import pinoHttp from 'pino-http';
import { getEnv } from './config/env.js';
import { logger } from './config/logger.js';
import { requestIdMiddleware } from './middleware/requestId.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';
import { createApiV1Router } from './routes/index.js';
import { AppError, ERROR_CODES } from './utils/AppError.js';

export function createApp(env = getEnv()) {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || env.ALLOWED_ORIGINS.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(
          new AppError(
            403,
            ERROR_CODES.FORBIDDEN,
            'Origin not allowed by CORS policy.'
          )
        );
      },
      credentials: true
    })
  );

  app.use(requestIdMiddleware);
  app.use(
    pinoHttp({
      logger,
      customProps: (req) => ({ requestId: req.requestId })
    })
  );

  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.use('/api/v1', createApiV1Router(env));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
