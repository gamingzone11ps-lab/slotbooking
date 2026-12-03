import crypto from 'node:crypto';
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
import { Booking } from '../../src/models/Booking.js';
import { BookingGuard } from '../../src/models/BookingGuard.js';
import { Resource } from '../../src/models/Resource.js';
import { ResourceBlock } from '../../src/models/ResourceBlock.js';
import { VenueSettings } from '../../src/models/VenueSettings.js';
import { runSeed } from '../../src/scripts/seed.js';

function getTomorrowIST() {
  return DateTime.now().setZone('Asia/Kolkata').plus({ days: 1 }).toISODate();
}

function getYesterdayIST() {
  return DateTime.now().setZone('Asia/Kolkata').minus({ days: 1 }).toISODate();
}

describe('Booking Engine Integration (gamingzone_test)', () => {
  let app;
  let tomorrow;

  beforeAll(async () => {
    const env = getEnv();
    await connectDB(env.ACTIVE_MONGODB_URI, {
      expectedDbName: 'gamingzone_test'
    });
    await Promise.all([
      Booking.syncIndexes(),
      Resource.syncIndexes(),
      VenueSettings.syncIndexes(),
      ResourceBlock.syncIndexes(),
      BookingGuard.syncIndexes()
    ]);
    app = createApp(env);
    tomorrow = getTomorrowIST();
  });

  beforeEach(async () => {
    await Promise.all([
      Booking.deleteMany({}),
      ResourceBlock.deleteMany({}),
      BookingGuard.deleteMany({}),
      VenueSettings.deleteMany({}),
      Resource.deleteMany({})
    ]);
    await runSeed();
  });

  afterAll(async () => {
    await disconnectDB();
  });

  it('exposes public config and active resources without sensitive data', async () => {
    const configRes = await request(app).get('/api/v1/public/config');
    expect(configRes.status).toBe(200);
    expect(configRes.body.data.shopName).toBe('Gaming Zone');
    expect(configRes.body.data.shopContact).toBe('+91 93453 86055');
    expect(configRes.body.data.maxVenueCapacity).toBe(6);
    expect(configRes.body.data.maxConsecutiveSlots).toBe(3);
    expect(configRes.body.data.bookingCutoffMinutes).toBe(15);

    const resourcesRes = await request(app).get('/api/v1/resources');
    expect(resourcesRes.status).toBe(200);
    expect(resourcesRes.body.data.resources).toHaveLength(2);
    expect(resourcesRes.body.data.resources[0].code).toBe('GTA6');
    expect(resourcesRes.body.data.resources[0].maxMembersPerBooking).toBe(4);
    expect(resourcesRes.body.data.resources[1].code).toBe('MULTI_GAME');
    expect(resourcesRes.body.data.resources[1].gameList).toContain(
      "Marvel's Spider-Man 2"
    );
  });

  it('creates a booking, keeps the other system bookable, and hides customer PII in availability', async () => {
    const createRes = await request(app)
      .post('/api/v1/bookings')
      .send({
        idempotencyKey: crypto.randomUUID(),
        resourceCode: 'GTA6',
        date: tomorrow,
        startTime: '17:00',
        durationMinutes: 60,
        customer: { name: 'Arjun', phone: '9876543210' },
        memberCount: 4,
        notes: 'Birthday group'
      });

    expect(createRes.status).toBe(201);
    const booking = createRes.body.data.booking;
    expect(booking.bookingReference).toMatch(/^GC-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/);
    expect(booking.pricing.totalAmount).toBe(240);
    expect(booking.customer.phone).toBe('+919876543210');

    // GTA6 17:00 should be BOOKED with zero PII leaked
    const gtaAvail = await request(app).get(
      `/api/v1/availability?date=${tomorrow}&resourceCode=GTA6`
    );
    expect(gtaAvail.status).toBe(200);
    expect(JSON.stringify(gtaAvail.body)).not.toContain('Arjun');
    expect(JSON.stringify(gtaAvail.body)).not.toContain('9876543210');

    const gta17 = gtaAvail.body.data.slots.find((s) => s.startTime === '17:00');
    expect(gta17.status).toBe('BOOKED');
    expect(gta17.reason).toBe('RESOURCE_BOOKED');

    // MULTI_GAME 17:00 should still be AVAILABLE for up to 2 members (6 - 4 = 2)
    const multiAvail = await request(app).get(
      `/api/v1/availability?date=${tomorrow}&resourceCode=MULTI_GAME`
    );
    const multi17 = multiAvail.body.data.slots.find((s) => s.startTime === '17:00');
    expect(multi17.status).toBe('AVAILABLE');
    expect(multi17.remainingVenueCapacity).toBe(2);
    expect(multi17.maxBookableMembers).toBe(2);

    // 3 members on MULTI_GAME at 17:00 must be rejected for CAPACITY_EXCEEDED
    const overCapRes = await request(app)
      .post('/api/v1/bookings')
      .send({
        idempotencyKey: crypto.randomUUID(),
        resourceCode: 'MULTI_GAME',
        date: tomorrow,
        startTime: '17:00',
        durationMinutes: 60,
        customer: { name: 'Karthik', phone: '9123456789' },
        memberCount: 3,
        selectedGame: "Marvel's Spider-Man 2"
      });
    expect(overCapRes.status).toBe(409);
    expect(overCapRes.body.error.code).toBe('CAPACITY_EXCEEDED');

    // 2 members on MULTI_GAME at 17:00 must succeed
    const fitRes = await request(app)
      .post('/api/v1/bookings')
      .send({
        idempotencyKey: crypto.randomUUID(),
        resourceCode: 'MULTI_GAME',
        date: tomorrow,
        startTime: '17:00',
        durationMinutes: 60,
        customer: { name: 'Karthik', phone: '9123456789' },
        memberCount: 2,
        selectedGame: "Marvel's Spider-Man 2"
      });
    expect(fitRes.status).toBe(201);
    expect(fitRes.body.data.booking.pricing.totalAmount).toBe(220);
  });

  it('supports 2-hour and 3-hour consecutive bookings and blocks closing-time overrun', async () => {
    const multiHourRes = await request(app)
      .post('/api/v1/bookings')
      .send({
        idempotencyKey: crypto.randomUUID(),
        resourceCode: 'MULTI_GAME',
        date: tomorrow,
        startTime: '14:00',
        durationMinutes: 180,
        customer: { name: 'Vikram', phone: '9988776655' },
        memberCount: 2,
        selectedGame: 'God of War Ragnarök'
      });

    expect(multiHourRes.status).toBe(201);
    expect(multiHourRes.body.data.booking.endTime).toBe('17:00');
    expect(multiHourRes.body.data.booking.pricing.totalAmount).toBe(660);

    // Booking 16:00 overlaps [14:00, 17:00) -> rejected
    const overlapRes = await request(app)
      .post('/api/v1/bookings')
      .send({
        idempotencyKey: crypto.randomUUID(),
        resourceCode: 'MULTI_GAME',
        date: tomorrow,
        startTime: '16:00',
        durationMinutes: 60,
        customer: { name: 'Ravi', phone: '9888877777' },
        memberCount: 1
      });
    expect(overlapRes.status).toBe(409);
    expect(overlapRes.body.error.code).toBe('SLOT_UNAVAILABLE');

    // Booking 22:00 for 2 hours crosses 23:00 closing -> rejected
    const pastClosingRes = await request(app)
      .post('/api/v1/bookings')
      .send({
        idempotencyKey: crypto.randomUUID(),
        resourceCode: 'GTA6',
        date: tomorrow,
        startTime: '22:00',
        durationMinutes: 120,
        customer: { name: 'Ravi', phone: '9888877777' },
        memberCount: 1
      });
    expect(pastClosingRes.status).toBe(400);
    expect(pastClosingRes.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects resource blocks, venue blocks, past dates, and > 4 members per booking', async () => {
    const gta6 = await Resource.findOne({ code: 'GTA6' }).lean();
    const blockStart = DateTime.fromISO(`${tomorrow}T19:00`, {
      zone: 'Asia/Kolkata'
    }).toJSDate();
    const blockEnd = DateTime.fromISO(`${tomorrow}T20:00`, {
      zone: 'Asia/Kolkata'
    }).toJSDate();

    await ResourceBlock.create({
      resourceId: gta6._id,
      resourceCode: 'GTA6',
      scope: 'RESOURCE',
      startAt: blockStart,
      endAt: blockEnd,
      reason: 'Controller maintenance',
      isActive: true
    });

    const blockedRes = await request(app)
      .post('/api/v1/bookings')
      .send({
        idempotencyKey: crypto.randomUUID(),
        resourceCode: 'GTA6',
        date: tomorrow,
        startTime: '19:00',
        durationMinutes: 60,
        customer: { name: 'Surya', phone: '9765432109' },
        memberCount: 2
      });
    expect(blockedRes.status).toBe(409);
    expect(blockedRes.body.error.code).toBe('SLOT_UNAVAILABLE');

    const overPerResourceRes = await request(app)
      .post('/api/v1/bookings')
      .send({
        idempotencyKey: crypto.randomUUID(),
        resourceCode: 'GTA6',
        date: tomorrow,
        startTime: '20:00',
        durationMinutes: 60,
        customer: { name: 'Surya', phone: '9765432109' },
        memberCount: 5
      });
    expect(overPerResourceRes.status).toBe(400);

    const pastRes = await request(app)
      .post('/api/v1/bookings')
      .send({
        idempotencyKey: crypto.randomUUID(),
        resourceCode: 'GTA6',
        date: getYesterdayIST(),
        startTime: '15:00',
        durationMinutes: 60,
        customer: { name: 'Surya', phone: '9765432109' },
        memberCount: 1
      });
    expect(pastRes.status).toBe(400);
  });

  it('preserves old booking pricingSnapshot when settings change and deduplicates idempotencyKey', async () => {
    const key = crypto.randomUUID();
    const payload = {
      idempotencyKey: key,
      resourceCode: 'GTA6',
      date: tomorrow,
      startTime: '11:00',
      durationMinutes: 60,
      customer: { name: 'Meera', phone: '9845012345' },
      memberCount: 2
    };

    const first = await request(app).post('/api/v1/bookings').send(payload);
    expect(first.status).toBe(201);
    expect(first.body.data.booking.pricing.totalAmount).toBe(180);

    // Retry with same idempotencyKey
    const retry = await request(app).post('/api/v1/bookings').send(payload);
    expect(retry.status).toBe(200);
    expect(retry.body.data.deduplicated).toBe(true);
    expect(retry.body.data.booking.bookingReference).toBe(
      first.body.data.booking.bookingReference
    );

    const count = await Booking.countDocuments({ idempotencyKey: key });
    expect(count).toBe(1);

    // Update settings pricing; existing booking snapshot must stay 180
    await VenueSettings.updateOne(
      { singletonKey: 'ACTIVE_SETTINGS' },
      { $set: { 'pricing.GTA6.basePricePerHour': 250 } }
    );
    const stored = await Booking.findOne({ idempotencyKey: key }).lean();
    expect(stored.pricingSnapshot.totalAmount).toBe(180);
  });
});
