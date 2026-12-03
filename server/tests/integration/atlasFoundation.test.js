import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import mongoose from 'mongoose';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { getEnv } from '../../src/config/env.js';
import {
  connectDB,
  disconnectDB,
  verifyTransactionSupport
} from '../../src/config/db.js';
import { Resource } from '../../src/models/Resource.js';
import { VenueSettings } from '../../src/models/VenueSettings.js';
import { runSeed } from '../../src/scripts/seed.js';
import { runExportBackup } from '../../src/scripts/exportBackup.js';
import { runRestoreBackup } from '../../src/scripts/restoreBackup.js';

describe('Atlas M0 foundation (gamingzone_test isolated DB)', () => {
  let tempBackupDir;

  beforeAll(async () => {
    const env = getEnv();
    await connectDB(env.ACTIVE_MONGODB_URI, {
      expectedDbName: 'gamingzone_test'
    });
    tempBackupDir = await fs.mkdtemp(path.join(os.tmpdir(), 'gz-backup-test-'));
  });

  afterAll(async () => {
    if (tempBackupDir) {
      await fs.rm(tempBackupDir, { recursive: true, force: true });
    }
    await disconnectDB();
  });

  it('connects strictly to gamingzone_test and supports ACID transactions', async () => {
    expect(mongoose.connection.name).toBe('gamingzone_test');
    const txResult = await verifyTransactionSupport();
    expect(txResult.ok).toBe(true);
    expect(txResult.dbName).toBe('gamingzone_test');
  });

  it('seeds resources and Gaming Zone settings idempotently', async () => {
    await runSeed();
    await runSeed();

    const resources = await Resource.find({}).sort({ sortOrder: 1 }).lean();
    expect(resources).toHaveLength(2);
    expect(resources.map((r) => r.code)).toEqual(['GTA6', 'MULTI_GAME']);
    expect(resources[1].gameList).toContain("Marvel's Spider-Man 2");

    const settings = await VenueSettings.findOne({
      singletonKey: 'ACTIVE_SETTINGS'
    }).lean();
    expect(settings).toBeTruthy();
    expect(settings.shopName).toBe('Gaming Zone');
    expect(settings.shopContact).toBe('+91 93453 86055');
    expect(settings.maxVenueCapacity).toBe(6);
    expect(settings.bookingCutoffMinutes).toBe(15);
    expect(settings.maxConsecutiveSlots).toBe(3);
  });

  it('exports EJSON backup snapshot with manifest checksums and restores cleanly', async () => {
    const result = await runExportBackup({
      backupRoot: tempBackupDir,
      retentionCount: 2
    });

    expect(result.manifest.database).toBe('gamingzone_test');
    expect(result.manifest.collections.resources.count).toBeGreaterThanOrEqual(2);
    expect(result.manifest.collections.venueSettings.count).toBe(1);

    // Mutate settings then verify checksum-verified transactional restore brings back original state
    await VenueSettings.updateOne(
      { singletonKey: 'ACTIVE_SETTINGS' },
      { $set: { shopName: 'MUTATED_TEMP' } }
    );
    await runRestoreBackup({ backupDir: result.targetDir });

    const restored = await VenueSettings.findOne({
      singletonKey: 'ACTIVE_SETTINGS'
    }).lean();
    expect(restored.shopName).toBe('Gaming Zone');
  });
});
