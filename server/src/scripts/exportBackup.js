import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { EJSON } from 'bson';
import { getEnv } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';

const COLLECTIONS_TO_EXPORT = [
  'resources',
  'venueSettings',
  'bookings',
  'resourceBlocks',
  'adminUsers',
  'adminAuditLogs',
  'bookingGuards'
];

async function pruneOldBackups(backupRoot, retentionCount) {
  const entries = await fs.readdir(backupRoot, { withFileTypes: true });
  const backupDirs = entries
    .filter((entry) => entry.isDirectory() && entry.name.startsWith('backup-'))
    .map((entry) => entry.name)
    .sort()
    .reverse();

  const toDelete = backupDirs.slice(retentionCount);
  for (const dirName of toDelete) {
    await fs.rm(path.join(backupRoot, dirName), { recursive: true, force: true });
  }
  return toDelete;
}

export async function runExportBackup({ backupRoot, retentionCount }) {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const targetDir = path.join(backupRoot, `backup-${timestamp}`);
  await fs.mkdir(targetDir, { recursive: true });

  const db = mongoose.connection.db;
  const existingCollections = new Set(
    (await db.listCollections().toArray()).map((c) => c.name)
  );

  const manifest = {
    createdAt: new Date().toISOString(),
    database: mongoose.connection.name,
    format: 'EJSON',
    collections: {}
  };

  for (const colName of COLLECTIONS_TO_EXPORT) {
    const docs = existingCollections.has(colName)
      ? await db.collection(colName).find({}).toArray()
      : [];

    const serialized = EJSON.stringify(docs, { relaxed: false }, 2);
    const fileName = `${colName}.ejson`;
    const filePath = path.join(targetDir, fileName);
    await fs.writeFile(filePath, serialized, 'utf8');

    const sha256 = crypto.createHash('sha256').update(serialized).digest('hex');
    manifest.collections[colName] = {
      file: fileName,
      count: docs.length,
      sha256
    };
  }

  await fs.writeFile(
    path.join(targetDir, 'manifest.json'),
    JSON.stringify(manifest, null, 2),
    'utf8'
  );

  const pruned = await pruneOldBackups(backupRoot, retentionCount);
  return { targetDir, manifest, pruned };
}

async function main() {
  const env = getEnv();
  await connectDB(env.ACTIVE_MONGODB_URI);

  try {
    const result = await runExportBackup({
      backupRoot: env.RESOLVED_BACKUP_DIR,
      retentionCount: env.BACKUP_RETENTION_COUNT
    });
    console.log(
      `Backup exported to ${result.targetDir} (pruned ${result.pruned.length} old backup(s)).`
    );
  } finally {
    await disconnectDB();
  }
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  main().catch((err) => {
    console.error('Backup export failed:', err.message);
    process.exit(1);
  });
}
