import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { DateTime } from 'luxon';
import request from 'supertest';
import {
  describe,
  it,
  expect,
  beforeAll,
  afterAll,
  beforeEach
} from 'vitest';
import { createApp } from '../../src/app.js';
import { getEnv } from '../../src/config/env.js';
import { connectDB, disconnectDB } from '../../src/config/db.js';
import { AdminAuditLog } from '../../src/models/AdminAuditLog.js';
import { AdminUser } from '../../src/models/AdminUser.js';
import { Booking } from '../../src/models/Booking.js';
import { BookingGuard } from '../../src/models/BookingGuard.js';
import { Resource } from '../../src/models/Resource.js';
import { ResourceBlock } from '../../src/models/ResourceBlock.js';
import { VenueSettings } from '../../src/models/VenueSettings.js';
import { runSeed } from '../../src/scripts/seed.js';

function getFutureIST(daysAhead = 1) {
  return DateTime.now()
    .setZone('Asia/Kolkata')
    .plus({ days: daysAhead })
    .toISODate();
}

function extractCookies(setCookieHeader = []) {
  const cookies = {};
  for (const raw of setCookieHeader) {
    const [pair] = raw.split(';');
    const eqIdx = pair.indexOf('=');
    if (eqIdx > 0) {
      cookies[pair.slice(0, eqIdx).trim()] = decodeURIComponent(
        pair.slice(eqIdx + 1).trim()
      );
    }
  }
  return cookies;
}

describe('Admin Blocks, Calendar & Settings (gamingzone_test)', () => {
  let app;
  let tomorrow;

  beforeAll(async () => {
    const env = getEnv();
    await connectDB(env.ACTIVE_MONGODB_URI, {
      expectedDbName: 'gamingzone_test'
    });
    await Promise.all([
      AdminUser.syncIndexes(),
      AdminAuditLog.syncIndexes(),
      Booking.syncIndexes(),
      Resource.syncIndexes(),
      VenueSettings.syncIndexes(),
      ResourceBlock.syncIndexes(),
      BookingGuard.syncIndexes()
    ]);
    app = createApp(env);
    tomorrow = getFutureIST(1);
  });

  beforeEach(async () => {
    await Promise.all([
      AdminUser.deleteMany({}),
      AdminAuditLog.deleteMany({}),
      Booking.deleteMany({}),
      ResourceBlock.deleteMany({}),
      BookingGuard.deleteMany({}),
      VenueSettings.deleteMany({}),
      Resource.deleteMany({})
    ]);
    await runSeed();

    const passwordHash = await bcrypt.hash('OwnerSecret#2026', 10);
    await AdminUser.create({
      username: 'owner',
      passwordHash,
      isActive: true,
      passwordChangedAt: new Date(Date.now() - 5000)
    });
  });

  afterAll(async () => {
    await disconnectDB();
  });

  async function loginAsOwner() {
    const agent = request.agent(app);
    const loginRes = await agent.post('/api/v1/admin/auth/login').send({
      username: 'owner',
      password: 'OwnerSecret#2026'
    });
    expect(loginRes.status).toBe(200);
    const cookies = extractCookies(loginRes.headers['set-cookie']);
    return { agent, csrf: cookies.gz_csrf };
  }

  it('creates and removes blocks, reflects them in calendar and public availability, and prevents blocking over confirmed bookings', async () => {
    const { agent, csrf } = await loginAsOwner();

    // Create customer booking at 14:00 on GTA6
    const bookRes = await request(app)
      .post('/api/v1/bookings')
      .send({
        idempotencyKey: crypto.randomUUID(),
        resourceCode: 'GTA6',
        date: tomorrow,
        startTime: '14:00',
        durationMinutes: 60,
        customer: { name: 'Kiran', phone: '9876543210' },
        memberCount: 3
      });
    expect(bookRes.status).toBe(201);

    // Blocking GTA6 at 14:00 must fail with 409
    const conflictBlock = await agent
      .post('/api/v1/admin/blocks')
      .set('X-CSRF-Token', csrf)
      .send({
        scope: 'RESOURCE',
        resourceCode: 'GTA6',
        date: tomorrow,
        startTime: '14:00',
        endTime: '15:00',
        reason: 'Maintenance'
      });
    expect(conflictBlock.status).toBe(409);

    // Block MULTI_GAME at 16:00-18:00
    const blockRes = await agent
      .post('/api/v1/admin/blocks')
      .set('X-CSRF-Token', csrf)
      .send({
        scope: 'RESOURCE',
        resourceCode: 'MULTI_GAME',
        date: tomorrow,
        startTime: '16:00',
        endTime: '18:00',
        reason: 'Private event'
      });
    expect(blockRes.status).toBe(201);
    const blockId = blockRes.body.data.block.id;

    // Calendar check shows both lanes and occupancy
    const calRes = await agent.get(`/api/v1/admin/calendar?date=${tomorrow}`);
    expect(calRes.status).toBe(200);
    const slot14 = calRes.body.data.timeline.find((s) => s.startTime === '14:00');
    const slot16 = calRes.body.data.timeline.find((s) => s.startTime === '16:00');
    expect(slot14.venueOccupancy).toBe(3);
    expect(slot14.lanes.GTA6.status).toBe('BOOKED');
    expect(slot16.lanes.MULTI_GAME.status).toBe('BLOCKED');

    // Public availability marks 16:00 & 17:00 on MULTI_GAME as BLOCKED
    const availRes = await request(app).get(
      `/api/v1/availability?date=${tomorrow}&resourceCode=MULTI_GAME`
    );
    expect(
      availRes.body.data.slots.find((s) => s.startTime === '16:00').status
    ).toBe('BLOCKED');

    // Unblock and verify slot becomes AVAILABLE
    const delRes = await agent
      .delete(`/api/v1/admin/blocks/${blockId}`)
      .set('X-CSRF-Token', csrf);
    expect(delRes.status).toBe(200);

    const availAfter = await request(app).get(
      `/api/v1/availability?date=${tomorrow}&resourceCode=MULTI_GAME`
    );
    expect(
      availAfter.body.data.slots.find((s) => s.startTime === '16:00').status
    ).toBe('AVAILABLE');
  });

  it('updates venue settings with conflict warnings for existing future bookings and updates resource game list', async () => {
    const { agent, csrf } = await loginAsOwner();

    // Existing confirmed booking at 21:00 with 4 members
    const existing = await request(app)
      .post('/api/v1/bookings')
      .send({
        idempotencyKey: crypto.randomUUID(),
        resourceCode: 'GTA6',
        date: tomorrow,
        startTime: '21:00',
        durationMinutes: 60,
        customer: { name: 'Dev', phone: '9876543211' },
        memberCount: 4
      });
    expect(existing.status).toBe(201);
    const origPrice = existing.body.data.booking.pricing.totalAmount;

    // Lower closingTime to 20:00 and maxVenueCapacity to 3, and raise GTA6 base price
    const patchRes = await agent
      .patch('/api/v1/admin/settings')
      .set('X-CSRF-Token', csrf)
      .send({
        closingTime: '20:00',
        maxVenueCapacity: 3,
        pricing: { GTA6: { basePricePerHour: 200 } }
      });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.warnings).toHaveLength(1);
    expect(patchRes.body.data.warnings[0].bookingReference).toBe(
      existing.body.data.booking.bookingReference
    );

    // Existing booking must NOT be altered or deleted
    const stored = await Booking.findOne({
      bookingReference: existing.body.data.booking.bookingReference
    }).lean();
    expect(stored.status).toBe('CONFIRMED');
    expect(stored.pricingSnapshot.totalAmount).toBe(origPrice);

    // Update MULTI_GAME gameList
    const resPatch = await agent
      .patch('/api/v1/admin/resources/MULTI_GAME')
      .set('X-CSRF-Token', csrf)
      .send({
        gameList: [
          "Marvel's Spider-Man 2",
          'God of War Ragnarök',
          'FIFA 26'
        ]
      });
    expect(resPatch.status).toBe(200);
    expect(resPatch.body.data.resource.gameList).toContain('FIFA 26');

    const publicResources = await request(app).get('/api/v1/resources');
    const multi = publicResources.body.data.resources.find(
      (r) => r.code === 'MULTI_GAME'
    );
    expect(multi.gameList).toContain('FIFA 26');
  });
});
