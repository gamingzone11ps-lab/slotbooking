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

function getFutureDateIST(daysAhead = 2) {
  return DateTime.now()
    .setZone('Asia/Kolkata')
    .plus({ days: daysAhead })
    .toISODate();
}

describe('Mandatory Booking Concurrency Tests (gamingzone_test)', () => {
  let app;
  let targetDate;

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
    targetDate = getFutureDateIST(2);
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

  it('1) allows exactly ONE booking when 5 concurrent customers race for the same GTA6 slot', async () => {
    const attempts = Array.from({ length: 5 }, (_, i) =>
      request(app)
        .post('/api/v1/bookings')
        .send({
          idempotencyKey: crypto.randomUUID(),
          resourceCode: 'GTA6',
          date: targetDate,
          startTime: '16:00',
          durationMinutes: 60,
          customer: { name: `Player ${i}`, phone: `987654321${i}` },
          memberCount: 2
        })
    );

    const results = await Promise.all(attempts);
    const created = results.filter((r) => r.status === 201);
    const conflicts = results.filter((r) => r.status === 409);

    expect(created).toHaveLength(1);
    expect(conflicts).toHaveLength(4);
    expect(await Booking.countDocuments({ status: 'CONFIRMED' })).toBe(1);
  });

  it('2) allows exactly ONE booking when 5 concurrent customers race for the same MULTI_GAME slot', async () => {
    const attempts = Array.from({ length: 5 }, (_, i) =>
      request(app)
        .post('/api/v1/bookings')
        .send({
          idempotencyKey: crypto.randomUUID(),
          resourceCode: 'MULTI_GAME',
          date: targetDate,
          startTime: '18:00',
          durationMinutes: 60,
          customer: { name: `Gamer ${i}`, phone: `981111111${i}` },
          memberCount: 2,
          selectedGame: "Marvel's Spider-Man 2"
        })
    );

    const results = await Promise.all(attempts);
    const created = results.filter((r) => r.status === 201);
    const conflicts = results.filter((r) => r.status === 409);

    expect(created).toHaveLength(1);
    expect(conflicts).toHaveLength(4);
    expect(await Booking.countDocuments({ status: 'CONFIRMED' })).toBe(1);
  });

  it('3) enforces combined 6-person venue capacity across both systems under simultaneous requests', async () => {
    // 4 members on GTA6 + 4 members on MULTI_GAME simultaneously = 8 > 6 capacity!
    // Exactly one of these 4-person bookings may succeed.
    const reqGta = request(app)
      .post('/api/v1/bookings')
      .send({
        idempotencyKey: crypto.randomUUID(),
        resourceCode: 'GTA6',
        date: targetDate,
        startTime: '20:00',
        durationMinutes: 60,
        customer: { name: 'Group A', phone: '9876500001' },
        memberCount: 4
      });

    const reqMulti = request(app)
      .post('/api/v1/bookings')
      .send({
        idempotencyKey: crypto.randomUUID(),
        resourceCode: 'MULTI_GAME',
        date: targetDate,
        startTime: '20:00',
        durationMinutes: 60,
        customer: { name: 'Group B', phone: '9876500002' },
        memberCount: 4
      });

    const [resA, resB] = await Promise.all([reqGta, reqMulti]);
    const statuses = [resA.status, resB.status].sort();
    expect(statuses).toEqual([201, 409]);

    const confirmed = await Booking.find({ status: 'CONFIRMED' }).lean();
    const totalMembers = confirmed.reduce((sum, b) => sum + b.memberCount, 0);
    expect(confirmed).toHaveLength(1);
    expect(totalMembers).toBeLessThanOrEqual(6);
  });

  it('4) creates exactly ONE booking when the same idempotencyKey is fired concurrently', async () => {
    const sharedKey = crypto.randomUUID();
    const payload = {
      idempotencyKey: sharedKey,
      resourceCode: 'GTA6',
      date: targetDate,
      startTime: '12:00',
      durationMinutes: 120,
      customer: { name: 'Retry Tester', phone: '9876599999' },
      memberCount: 3
    };

    const responses = await Promise.all(
      Array.from({ length: 5 }, () =>
        request(app).post('/api/v1/bookings').send(payload)
      )
    );

    expect(responses.every((r) => r.status === 200 || r.status === 201)).toBe(
      true
    );

    const refs = new Set(
      responses.map((r) => r.body.data.booking.bookingReference)
    );
    expect(refs.size).toBe(1);
    expect(await Booking.countDocuments({ idempotencyKey: sharedKey })).toBe(1);
  });
});
