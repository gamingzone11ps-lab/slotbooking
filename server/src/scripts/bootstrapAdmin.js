import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import bcrypt from 'bcryptjs';
import { getEnv } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { AdminUser } from '../models/AdminUser.js';

async function promptCredentials() {
  const rl = readline.createInterface({ input, output });
  try {
    const username = (await rl.question('Admin username (min 3 chars): ')).trim();
    const password = (await rl.question('Admin password (min 10 chars): ')).trim();
    return { username, password };
  } finally {
    rl.close();
  }
}

async function main() {
  const env = getEnv();
  const forceReset = process.argv.includes('--reset');

  let username = process.env.ADMIN_BOOTSTRAP_USERNAME?.trim();
  let password = process.env.ADMIN_BOOTSTRAP_PASSWORD?.trim();

  if (!username || !password) {
    const prompted = await promptCredentials();
    username = username || prompted.username;
    password = password || prompted.password;
  }

  if (!username || username.length < 3 || username.length > 64) {
    throw new Error('Username must be between 3 and 64 characters.');
  }
  if (!password || password.length < 10) {
    throw new Error('Password must be at least 10 characters long.');
  }

  await connectDB(env.ACTIVE_MONGODB_URI);

  try {
    const normalizedUsername = username.toLowerCase();
    const existing = await AdminUser.findOne({ username: normalizedUsername });

    if (existing && !forceReset) {
      console.log(
        `Admin user "${normalizedUsername}" already exists. Pass --reset to update password.`
      );
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);

    if (existing && forceReset) {
      existing.passwordHash = passwordHash;
      existing.isActive = true;
      existing.passwordChangedAt = new Date();
      await existing.save();
      console.log(`Admin user "${normalizedUsername}" password updated.`);
    } else {
      await AdminUser.create({
        username: normalizedUsername,
        passwordHash,
        isActive: true,
        passwordChangedAt: new Date()
      });
      console.log(`Admin user "${normalizedUsername}" created successfully.`);
    }
  } finally {
    await disconnectDB();
  }
}

main().catch((err) => {
  console.error('Admin bootstrap failed:', err.message);
  process.exit(1);
});
