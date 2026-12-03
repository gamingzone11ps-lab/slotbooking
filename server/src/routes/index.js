import { Router } from 'express';
import { createAdminRouter } from './adminRoutes.js';
import { createHealthRouter } from './healthRoutes.js';
import { createPublicRouter } from './publicRoutes.js';

export function createApiV1Router(env) {
  const router = Router();

  router.use('/', createHealthRouter(env));
  router.use('/', createPublicRouter(env));
  router.use('/admin', createAdminRouter(env));

  return router;
}
