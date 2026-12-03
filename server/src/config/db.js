import dns from 'node:dns';
import mongoose from 'mongoose';
import { logger } from './logger.js';

function ensureSrvDnsResolution(uri) {
  if (!uri.startsWith('mongodb+srv://')) return;
  const currentServers = dns.getServers();
  const onlyLoopback =
    currentServers.length === 0 ||
    currentServers.every((s) => s === '127.0.0.1' || s === '::1');

  if (onlyLoopback) {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
    logger.warn(
      { previousServers: currentServers },
      'Node DNS resolver only had loopback servers; switched to public DNS for mongodb+srv SRV lookup'
    );
  }
}

export async function connectDB(uri, { expectedDbName } = {}) {
  if (!uri) {
    throw new Error('MongoDB connection URI is required');
  }

  ensureSrvDnsResolution(uri);
  mongoose.set('strictQuery', true);

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000
  });

  const connectedDbName = mongoose.connection.name;

  if (expectedDbName && connectedDbName !== expectedDbName) {
    await mongoose.disconnect();
    throw new Error(
      `Database isolation check failed: expected "${expectedDbName}", connected to "${connectedDbName}"`
    );
  }

  if (process.env.NODE_ENV === 'test' && connectedDbName !== 'gamingzone_test') {
    await mongoose.disconnect();
    throw new Error(
      `Refusing to run tests against non-test database "${connectedDbName}"`
    );
  }

  logger.info({ dbName: connectedDbName }, 'Connected to MongoDB');
  return mongoose.connection;
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    logger.info('Disconnected from MongoDB');
  }
}

export async function verifyTransactionSupport() {
  if (mongoose.connection.readyState !== 1) {
    throw new Error('MongoDB must be connected before verifying transactions');
  }

  const admin = mongoose.connection.db.admin();
  const hello = await admin.command({ hello: 1 });
  const isReplicaSetOrMongos = Boolean(hello.setName || hello.msg === 'isdbgrid');

  if (!isReplicaSetOrMongos) {
    throw new Error(
      'MongoDB deployment is standalone and does not support multi-document ACID transactions. Use a replica set (e.g. MongoDB Atlas).'
    );
  }

  const checkCollection = mongoose.connection.db.collection('_tx_verification');
  const markerId = `tx-check-${Date.now()}`;
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      await checkCollection.insertOne(
        { _id: markerId, verifiedAt: new Date() },
        { session }
      );
      await checkCollection.updateOne(
        { _id: markerId },
        { $set: { updated: true } },
        { session }
      );
      await checkCollection.deleteOne({ _id: markerId }, { session });
    });
  } finally {
    await session.endSession();
  }

  return {
    ok: true,
    dbName: mongoose.connection.name,
    replicaSet: hello.setName || 'mongos'
  };
}
