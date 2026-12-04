import crypto from 'node:crypto';
import { AppError, ERROR_CODES } from '../utils/AppError.js';
import { verifyAdminToken } from '../services/authService.js';

export const ADMIN_TOKEN_COOKIE = 'gz_admin_token';
export const CSRF_COOKIE = 'gz_csrf';
const COOKIE_MAX_AGE_MS = 8 * 60 * 60 * 1000;

export function setCsrfCookie(res, { csrfToken, cookieSecure, sameSite = 'lax' }) {
  res.cookie(CSRF_COOKIE, csrfToken, {
    httpOnly: false,
    secure: cookieSecure,
    sameSite,
    path: '/',
    maxAge: COOKIE_MAX_AGE_MS
  });
}

export function setAuthCookies(
  res,
  { token, csrfToken, cookieSecure, sameSite = 'lax' }
) {
  res.cookie(ADMIN_TOKEN_COOKIE, token, {
    httpOnly: true,
    secure: cookieSecure,
    sameSite,
    path: '/api/v1',
    maxAge: COOKIE_MAX_AGE_MS
  });

  setCsrfCookie(res, { csrfToken, cookieSecure, sameSite });
}

export function clearAuthCookies(res, { cookieSecure, sameSite = 'lax' }) {
  res.clearCookie(ADMIN_TOKEN_COOKIE, {
    httpOnly: true,
    secure: cookieSecure,
    sameSite,
    path: '/api/v1'
  });
  res.clearCookie(CSRF_COOKIE, {
    httpOnly: false,
    secure: cookieSecure,
    sameSite,
    path: '/'
  });
}

export function requireAdminAuth(env) {
  return async (req, _res, next) => {
    try {
      const token = req.cookies?.[ADMIN_TOKEN_COOKIE];
      const adminUser = await verifyAdminToken(token, env.ADMIN_SESSION_SECRET);
      req.adminUser = adminUser;
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function requireCsrf(req, _res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return next();
  }

  const cookieToken = req.cookies?.[CSRF_COOKIE];
  const headerToken = req.headers['x-csrf-token'];

  if (
    typeof cookieToken !== 'string' ||
    typeof headerToken !== 'string' ||
    cookieToken.length === 0 ||
    cookieToken.length !== headerToken.length
  ) {
    return next(
      new AppError(
        403,
        ERROR_CODES.FORBIDDEN,
        'Security token missing or invalid. Please refresh and try again.'
      )
    );
  }

  const a = Buffer.from(cookieToken, 'utf8');
  const b = Buffer.from(headerToken, 'utf8');
  if (!crypto.timingSafeEqual(a, b)) {
    return next(
      new AppError(
        403,
        ERROR_CODES.FORBIDDEN,
        'Security token missing or invalid. Please refresh and try again.'
      )
    );
  }

  return next();
}
