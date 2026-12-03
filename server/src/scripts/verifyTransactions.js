import { getEnv, extractMongoDatabaseName } from '../config/env.js';
import {
  connectDB,
  disconnectDB,
  verifyTransactionSupport
} from '../config/db.js';

async function main() {
  const env = getEnv();
  const useTestDb = process.argv.includes('--test-db');
  const uri = useTestDb ? env.MONGODB_TEST_URI : env.ACTIVE_MONGODB_URI;

  if (!uri) {
    throw new Error(
      useTestDb
        ? 'MONGODB_TEST_URI is not set in .env'
        : 'MONGODB_URI is not set in .env'
    );
  }

  const expectedDbName = useTestDb ? 'gamingzone_test' : extractMongoDatabaseName(uri);
  await connectDB(uri, { expectedDbName });

  try {
    const result = await verifyTransactionSupport();
    console.log('Transaction verification succeeded:', JSON.stringify(result));
  } finally {
    await disconnectDB();
  }
}

main().catch((err) => {
  console.error('Transaction verification failed:', err.message);
  process.exit(1);
});
