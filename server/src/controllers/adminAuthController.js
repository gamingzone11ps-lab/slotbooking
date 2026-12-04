import { sendSuccess } from '../utils/apiResponse.js';
import {
  clearAuthCookies,
  CSRF_COOKIE,
  setAuthCookies,
  setCsrfCookie
} from '../middleware/adminAuth.js';
import {
  changeAdminPassword,
  generateCsrfToken,
  loginAdmin
} from '../services/authService.js';
import {
  adminLoginSchema,
  changePasswordSchema
} from '../validators/adminValidators.js';

export function createAdminAuthController(env) {
  return {
    async handleLogin(req, res, next) {
      try {
        const body = adminLoginSchema.parse(req.body);
        const result = await loginAdmin({
          username: body.username,
          password: body.password,
          secret: env.ADMIN_SESSION_SECRET,
          requestId: req.requestId
        });

        setAuthCookies(res, {
          token: result.token,
          csrfToken: result.csrfToken,
          cookieSecure: env.COOKIE_SECURE,
          sameSite: env.COOKIE_SAMESITE
        });

        return sendSuccess(
          res,
          { admin: result.admin, csrfToken: result.csrfToken },
          'Logged in successfully.'
        );
      } catch (err) {
        return next(err);
      }
    },

    handleLogout(_req, res) {
      clearAuthCookies(res, {
        cookieSecure: env.COOKIE_SECURE,
        sameSite: env.COOKIE_SAMESITE
      });
      return sendSuccess(res, { loggedOut: true }, 'Logged out.');
    },

    handleMe(req, res) {
      let csrfToken = req.cookies?.[CSRF_COOKIE];
      if (!csrfToken) {
        csrfToken = generateCsrfToken();
        setCsrfCookie(res, {
          csrfToken,
          cookieSecure: env.COOKIE_SECURE,
          sameSite: env.COOKIE_SAMESITE
        });
      }

      return sendSuccess(res, {
        admin: {
          id: req.adminUser.id,
          username: req.adminUser.username,
          lastLoginAt: req.adminUser.lastLoginAt
        },
        csrfToken
      });
    },

    async handleChangePassword(req, res, next) {
      try {
        const body = changePasswordSchema.parse(req.body);
        const result = await changeAdminPassword({
          adminUserId: req.adminUser.id,
          currentPassword: body.currentPassword,
          newPassword: body.newPassword,
          secret: env.ADMIN_SESSION_SECRET,
          requestId: req.requestId
        });

        setAuthCookies(res, {
          token: result.token,
          csrfToken: result.csrfToken,
          cookieSecure: env.COOKIE_SECURE,
          sameSite: env.COOKIE_SAMESITE
        });

        return sendSuccess(
          res,
          { passwordUpdated: true, csrfToken: result.csrfToken },
          'Password updated successfully.'
        );
      } catch (err) {
        return next(err);
      }
    }
  };
}
