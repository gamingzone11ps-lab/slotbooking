import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { parseEnv } from '../../src/config/env.js';

const testEnv = parseEnv({
  NODE_ENV: 'test',
  PORT: '5000',
  CLIENT_ORIGIN: 'http://localhost:5173',
  MONGODB_TEST_URI: 'mongodb+srv://u:p@c.mongodb.net/gamingzone_test',
  VENUE_TIMEZONE: 'Asia/Kolkata',
  ADMIN_SESSION_SECRET: '12345678901234567890123456789012'
});

describe('API foundation endpoints and error handling', () => {
  const app = createApp(testEnv);

  it('returns standard health payload and X-Request-Id header', async () => {
    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.headers['x-request-id']).toBeTruthy();
    expect(res.body.success).toBe(true);
    expect(res.body.data.service).toBe('gaming-zone-api');
    expect(res.body.data.timezone).toBe('Asia/Kolkata');
  });

  it('returns 404 NOT_FOUND with standardized error shape for unknown routes', async () => {
    const res = await request(app).get('/api/v1/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: 'Route not found: GET /api/v1/does-not-exist'
      }
    });
  });

  it('blocks disallowed CORS origins cleanly', async () => {
    const res = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'https://evil.example.com');

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
});
