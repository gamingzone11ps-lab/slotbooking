import { describe, it, expect } from 'vitest';
import { parseEnv, extractMongoDatabaseName } from '../../src/config/env.js';

const BASE_SECRET = '12345678901234567890123456789012';

describe('env validation and database isolation', () => {
  it('extracts database name from MongoDB URIs', () => {
    expect(
      extractMongoDatabaseName(
        'mongodb+srv://user:pass@cluster.mongodb.net/gamingzone?retryWrites=true'
      )
    ).toBe('gamingzone');
    expect(
      extractMongoDatabaseName(
        'mongodb+srv://user:pass@cluster.mongodb.net/gamingzone_test?w=majority'
      )
    ).toBe('gamingzone_test');
  });

  it('requires MONGODB_TEST_URI to point strictly to gamingzone_test in test mode', () => {
    expect(() =>
      parseEnv({
        NODE_ENV: 'test',
        MONGODB_TEST_URI: 'mongodb+srv://u:p@c.mongodb.net/gamingzone',
        ADMIN_SESSION_SECRET: BASE_SECRET
      })
    ).toThrow(/gamingzone_test/);

    const parsed = parseEnv({
      NODE_ENV: 'test',
      MONGODB_TEST_URI: 'mongodb+srv://u:p@c.mongodb.net/gamingzone_test',
      ADMIN_SESSION_SECRET: BASE_SECRET
    });

    expect(parsed.ACTIVE_MONGODB_URI).toContain('/gamingzone_test');
    expect(parsed.VENUE_TIMEZONE).toBe('Asia/Kolkata');
  });

  it('prevents development/production from connecting to gamingzone_test', () => {
    expect(() =>
      parseEnv({
        NODE_ENV: 'development',
        MONGODB_URI: 'mongodb+srv://u:p@c.mongodb.net/gamingzone_test',
        ADMIN_SESSION_SECRET: BASE_SECRET
      })
    ).toThrow(/must not point to the isolated gamingzone_test/);
  });

  it('rejects invalid timezone or short session secret', () => {
    expect(() =>
      parseEnv({
        NODE_ENV: 'development',
        MONGODB_URI: 'mongodb+srv://u:p@c.mongodb.net/gamingzone',
        VENUE_TIMEZONE: 'Mars/Olympus',
        ADMIN_SESSION_SECRET: BASE_SECRET
      })
    ).toThrow(/VENUE_TIMEZONE/);

    expect(() =>
      parseEnv({
        NODE_ENV: 'development',
        MONGODB_URI: 'mongodb+srv://u:p@c.mongodb.net/gamingzone',
        ADMIN_SESSION_SECRET: 'too-short'
      })
    ).toThrow(/ADMIN_SESSION_SECRET/);
  });

  it('defaults COOKIE_SAMESITE to none in production when COOKIE_SECURE is true and validates consistency', () => {
    const prod = parseEnv({
      NODE_ENV: 'production',
      MONGODB_URI: 'mongodb+srv://u:p@c.mongodb.net/gamingzone',
      ADMIN_SESSION_SECRET: BASE_SECRET
    });
    expect(prod.COOKIE_SECURE).toBe(true);
    expect(prod.COOKIE_SAMESITE).toBe('none');

    expect(() =>
      parseEnv({
        NODE_ENV: 'development',
        MONGODB_URI: 'mongodb+srv://u:p@c.mongodb.net/gamingzone',
        ADMIN_SESSION_SECRET: BASE_SECRET,
        COOKIE_SECURE: 'false',
        COOKIE_SAMESITE: 'none'
      })
    ).toThrow(/COOKIE_SECURE must be true/);
  });
});
