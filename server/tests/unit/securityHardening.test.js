import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { parseEnv } from '../../src/config/env.js';
import { createAdminLoginLimiter } from '../../src/middleware/rateLimiters.js';
import express from 'express';

const testEnv = parseEnv({
  NODE_ENV: 'test',
  PORT: '5000',
  CLIENT_ORIGIN: 'http://localhost:5173',
  MONGODB_TEST_URI: 'mongodb+srv://u:p@c.mongodb.net/gamingzone_test',
  VENUE_TIMEZONE: 'Asia/Kolkata',
  ADMIN_SESSION_SECRET: '12345678901234567890123456789012'
});

describe('Security hardening headers and rate limiters', () => {
  it('sets helmet security headers and hides X-Powered-By', async () => {
    const app = createApp(testEnv);
    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('rejects malformed JSON without leaking internal stack traces', async () => {
    const app = createApp(testEnv);
    const res = await request(app)
      .post('/api/v1/bookings')
      .set('Content-Type', 'application/json')
      .send('{"broken":');

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.stack).toBeUndefined();
  });

  it('rate limits login attempts when active (non-test mode)', async () => {
    const miniApp = express();
    miniApp.post(
      '/login',
      createAdminLoginLimiter({ NODE_ENV: 'production' }),
      (_req, res) => res.status(401).json({ ok: false })
    );

    for (let i = 0; i < 10; i += 1) {
      const attempt = await request(miniApp).post('/login').send({});
      expect(attempt.status).toBe(401);
    }

    const blocked = await request(miniApp).post('/login').send({});
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('TOO_MANY_REQUESTS');
  });
});
