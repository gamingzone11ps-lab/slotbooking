import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { EJSON } from 'bson';
import { getEnv } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';

function getArgValue(flag) {
  const idx = process.argv.indexOf(flag);
  if (idx === -1 || idx + 1 >= process.argv.length) return null;
  return process.argv[idx + 1];
}

export async function runRestoreBackup({ backupDir }) {
  const manifestRaw = await fs.readFile(
    path.join(backupDir, 'manifest.json'),
    'utf8'
  );
  const manifest = JSON.parse(manifestRaw);
  const db = mongoose.connection.db;
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      for (const [colName, meta] of Object.entries(manifest.collections)) {
        const content = await fs.readFile(
          path.join(backupDir, meta.file),
          'utf8'
        );
        const actualHash = crypto
          .createHash('sha256')
          .update(content)
          .digest('hex');

        if (actualHash !== meta.sha256) {
          throw new Error(
            `Checksum mismatch for ${meta.file}; aborting restore.`
          );
        }

        const docs = EJSON.parse(content);
        const collection = db.collection(colName);
        await collection.deleteMany({}, { session });
        if (docs.length > 0) {
          await collection.insertMany(docs, { session });
        }
      }
    });
  } finally {
    await session.endSession();
  }

  return { database: mongoose.connection.name, manifest };
}

async function main() {
  const dirArg = getArgValue('--dir');
  const confirmed = process.argv.includes('--confirm');

  if (!dirArg) {
    throw new Error(
      'Usage: npm run backup:restore -- --dir <backup-folder> --confirm'
    );
  }
  if (!confirmed) {
    throw new Error(
      'Refusing destructive restore without --confirm flag. Restoring replaces existing collection data.'
    );
  }

  const env = getEnv();
  const backupDir = path.resolve(process.cwd(), dirArg);
  await connectDB(env.ACTIVE_MONGODB_URI);

  try {
    const res = await runRestoreBackup({ backupDir });
    console.log(
      `Successfully restored backup from ${backupDir} into ${res.database}.`
    );
  } finally {
    await disconnectDB();
  }
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  main().catch((err) => {
    console.error('Backup restore failed:', err.message);
    process.exit(1);
  });
}
