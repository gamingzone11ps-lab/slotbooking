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

function getTodayIST() {
  return DateTime.now().setZone('Asia/Kolkata').toISODate();
}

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

describe('Admin Auth, Bookings, Audit Logs & Concurrency #5 (gamingzone_test)', () => {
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
    expect(cookies.gz_admin_token).toBeTruthy();
    expect(cookies.gz_csrf).toBeTruthy();
    return { agent, csrf: cookies.gz_csrf, cookies };
  }

  it('rejects unauthenticated requests and enforces CSRF + passwordChangedAt invalidation', async () => {
    const unauthSummary = await request(app).get('/api/v1/admin/dashboard/summary');
    expect(unauthSummary.status).toBe(401);

    const badLogin = await request(app)
      .post('/api/v1/admin/auth/login')
      .send({ username: 'owner', password: 'WrongPassword123' });
    expect(badLogin.status).toBe(401);

    const { agent, csrf, cookies } = await loginAsOwner();

    const meRes = await agent.get('/api/v1/admin/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.admin.username).toBe('owner');

    // Mutation without X-CSRF-Token must fail with 403
    const noCsrf = await agent
      .post('/api/v1/admin/bookings')
      .send({
        resourceCode: 'GTA6',
        date: tomorrow,
        startTime: '14:00',
        durationMinutes: 60,
        customer: { name: 'Walkin', phone: '9876543210' },
        memberCount: 2
      });
    expect(noCsrf.status).toBe(403);
    expect(noCsrf.body.error.code).toBe('FORBIDDEN');

    // Wait 1.1s so passwordChangedAt > old token iat (JWT iat has 1s precision)
    await new Promise((resolve) => setTimeout(resolve, 1100));

    const pwChangeRes = await agent
      .post('/api/v1/admin/auth/change-password')
      .set('X-CSRF-Token', csrf)
      .send({
        currentPassword: 'OwnerSecret#2026',
        newPassword: 'NewOwnerPass#2027'
      });
    expect(pwChangeRes.status).toBe(200);

    // Old token must now be rejected
    const staleRes = await request(app)
      .get('/api/v1/admin/auth/me')
      .set('Cookie', [`gz_admin_token=${cookies.gz_admin_token}`]);
    expect(staleRes.status).toBe(401);
  });

  it('creates walk-in booking, searches, edits, cancels (restoring availability), and records audit logs', async () => {
    const { agent, csrf } = await loginAsOwner();
    const todayStr = getTodayIST();

    // Create manual walk-in booking for tomorrow 15:00 (2 members)
    const createRes = await agent
      .post('/api/v1/admin/bookings')
      .set('X-CSRF-Token', csrf)
      .send({
        resourceCode: 'GTA6',
        date: tomorrow,
        startTime: '15:00',
        durationMinutes: 60,
        customer: { name: 'Rohan', phone: '9876543210' },
        memberCount: 2,
        notes: 'Walk-in'
      });

    expect(createRes.status).toBe(201);
    const created = createRes.body.data.booking;
    expect(created.source).toBe('ADMIN');
    expect(created.pricingSnapshot.totalAmount).toBe(180);

    // Search by reference & phone
    const searchRes = await agent.get(
      `/api/v1/admin/bookings?search=${created.bookingReference}`
    );
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.bookings).toHaveLength(1);

    // Edit booking to MULTI_GAME, 3 members, 2 hours -> 280 * 2 = 560
    const editRes = await agent
      .patch(`/api/v1/admin/bookings/${created.id}`)
      .set('X-CSRF-Token', csrf)
      .send({
        resourceCode: 'MULTI_GAME',
        memberCount: 3,
        durationMinutes: 120,
        selectedGame: 'God of War Ragnarök',
        reason: 'Switched console'
      });
    expect(editRes.status).toBe(200);
    expect(editRes.body.data.booking.pricingSnapshot.totalAmount).toBe(560);

    // GTA6 15:00 should now be AVAILABLE again
    const gtaAvail = await request(app).get(
      `/api/v1/availability?date=${tomorrow}&resourceCode=GTA6`
    );
    expect(
      gtaAvail.body.data.slots.find((s) => s.startTime === '15:00').status
    ).toBe('AVAILABLE');

    // Cancel booking and verify MULTI_GAME 15:00 becomes AVAILABLE
    const cancelRes = await agent
      .post(`/api/v1/admin/bookings/${created.id}/cancel`)
      .set('X-CSRF-Token', csrf)
      .send({ reason: 'Customer rescheduled' });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.booking.status).toBe('CANCELLED');

    const multiAvail = await request(app).get(
      `/api/v1/availability?date=${tomorrow}&resourceCode=MULTI_GAME`
    );
    expect(
      multiAvail.body.data.slots.find((s) => s.startTime === '15:00').status
    ).toBe('AVAILABLE');

    // Dashboard summary check
    const summaryRes = await agent.get('/api/v1/admin/dashboard/summary');
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.data.todayDate).toBe(todayStr);

    // Audit logs check (no passwordHash or secrets)
    const auditRes = await agent.get('/api/v1/admin/audit-logs');
    expect(auditRes.status).toBe(200);
    const actions = auditRes.body.data.logs.map((l) => l.action);
    expect(actions).toContain('BOOKING_CREATED');
    expect(actions).toContain('BOOKING_UPDATED');
    expect(actions).toContain('BOOKING_CANCELLED');
    expect(JSON.stringify(auditRes.body)).not.toContain('passwordHash');
  });

  it('5) keeps final state conflict-free when admin edits a booking while a customer races for the target slot', async () => {
    const { agent, csrf } = await loginAsOwner();

    // Seed an existing confirmed GTA6 booking at 12:00
    const initialRes = await agent
      .post('/api/v1/admin/bookings')
      .set('X-CSRF-Token', csrf)
      .send({
        resourceCode: 'GTA6',
        date: tomorrow,
        startTime: '12:00',
        durationMinutes: 60,
        customer: { name: 'Admin Guest', phone: '9876500011' },
        memberCount: 2
      });
    expect(initialRes.status).toBe(201);
    const bookingId = initialRes.body.data.booking.id;

    // Concurrently: Admin tries to move that booking to 14:00 WHILE a customer tries to book 14:00
    const adminEditReq = agent
      .patch(`/api/v1/admin/bookings/${bookingId}`)
      .set('X-CSRF-Token', csrf)
      .send({ startTime: '14:00' });

    const customerBookReq = request(app)
      .post('/api/v1/bookings')
      .send({
        idempotencyKey: crypto.randomUUID(),
        resourceCode: 'GTA6',
        date: tomorrow,
        startTime: '14:00',
        durationMinutes: 60,
        customer: { name: 'Racing Customer', phone: '9876500022' },
        memberCount: 2
      });

    const [editRes, custRes] = await Promise.all([adminEditReq, customerBookReq]);
    const adminWon = editRes.status === 200 && custRes.status === 409;
    const customerWon = editRes.status === 409 && custRes.status === 201;
    expect(adminWon || customerWon).toBe(true);

    const at14 = await Booking.find({
      resourceCode: 'GTA6',
      status: 'CONFIRMED',
      startAt: DateTime.fromISO(`${tomorrow}T14:00`, {
        zone: 'Asia/Kolkata'
      }).toJSDate()
    }).lean();
    expect(at14).toHaveLength(1);
  });
});
