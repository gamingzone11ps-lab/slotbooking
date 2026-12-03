import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { AdminUser } from '../models/AdminUser.js';
import { AppError, ERROR_CODES } from '../utils/AppError.js';
import { recordAuditLog } from './auditService.js';

const TOKEN_TTL_SECONDS = 8 * 60 * 60; // 8 hours

export function generateCsrfToken() {
  return crypto.randomBytes(32).toString('hex');
}

export function signAdminToken(adminUser, secret) {
  return jwt.sign(
    {
      sub: adminUser._id.toString(),
      username: adminUser.username
    },
    secret,
    { expiresIn: TOKEN_TTL_SECONDS }
  );
}

export async function verifyAdminToken(token, secret) {
  if (!token) {
    throw new AppError(401, ERROR_CODES.UNAUTHORIZED, 'Please log in to continue.');
  }

  let payload;
  try {
    payload = jwt.verify(token, secret);
  } catch {
    throw new AppError(401, ERROR_CODES.UNAUTHORIZED, 'Please log in to continue.');
  }

  const adminUser = await AdminUser.findById(payload.sub).lean();
  if (!adminUser || !adminUser.isActive) {
    throw new AppError(401, ERROR_CODES.UNAUTHORIZED, 'Please log in to continue.');
  }

  if (adminUser.passwordChangedAt && payload.iat) {
    const changedAtSec = Math.floor(
      new Date(adminUser.passwordChangedAt).getTime() / 1000
    );
    if (payload.iat < changedAtSec) {
      throw new AppError(
        401,
        ERROR_CODES.UNAUTHORIZED,
        'Session expired due to password change. Please log in again.'
      );
    }
  }

  return {
    _id: adminUser._id,
    id: adminUser._id.toString(),
    username: adminUser.username,
    lastLoginAt: adminUser.lastLoginAt
  };
}

export async function loginAdmin({ username, password, secret, requestId }) {
  const normalizedUsername = String(username || '').trim().toLowerCase();
  const adminUser = await AdminUser.findOne({ username: normalizedUsername }).select(
    '+passwordHash'
  );

  if (!adminUser || !adminUser.isActive) {
    throw new AppError(
      401,
      ERROR_CODES.UNAUTHORIZED,
      'Invalid username or password.'
    );
  }

  const matches = await bcrypt.compare(password, adminUser.passwordHash);
  if (!matches) {
    throw new AppError(
      401,
      ERROR_CODES.UNAUTHORIZED,
      'Invalid username or password.'
    );
  }

  adminUser.lastLoginAt = new Date();
  await adminUser.save();

  const token = signAdminToken(adminUser, secret);
  const csrfToken = generateCsrfToken();

  await recordAuditLog({
    adminUser,
    action: 'ADMIN_LOGIN',
    entityType: 'ADMIN_USER',
    entityId: adminUser._id.toString(),
    requestId
  });

  return {
    admin: {
      id: adminUser._id.toString(),
      username: adminUser.username,
      lastLoginAt: adminUser.lastLoginAt
    },
    token,
    csrfToken
  };
}

export async function changeAdminPassword({
  adminUserId,
  currentPassword,
  newPassword,
  secret,
  requestId
}) {
  const adminUser = await AdminUser.findById(adminUserId).select('+passwordHash');
  if (!adminUser || !adminUser.isActive) {
    throw new AppError(401, ERROR_CODES.UNAUTHORIZED, 'Please log in to continue.');
  }

  const currentOk = await bcrypt.compare(currentPassword, adminUser.passwordHash);
  if (!currentOk) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      'Current password is incorrect.'
    );
  }

  if (currentPassword === newPassword) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      'New password must be different from your current password.'
    );
  }

  adminUser.passwordHash = await bcrypt.hash(newPassword, 12);
  adminUser.passwordChangedAt = new Date();
  adminUser.mustChangePassword = false;
  await adminUser.save();

  const token = signAdminToken(adminUser, secret);
  const csrfToken = generateCsrfToken();

  await recordAuditLog({
    adminUser,
    action: 'ADMIN_PASSWORD_CHANGED',
    entityType: 'ADMIN_USER',
    entityId: adminUser._id.toString(),
    requestId
  });

  return { token, csrfToken };
}
