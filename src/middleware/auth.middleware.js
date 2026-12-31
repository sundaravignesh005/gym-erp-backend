const jwt = require('jsonwebtoken');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const User = require('../modules/auth/user.model');
const AuditLog = require('../modules/auth/auditLog.model');

/**
 * Verifies JWT Bearer token (or ?token= query param for binary PDF downloads)
 * and attaches the active user record to req.user.
 */
async function authenticate(req, res, next) {
  try {
    let token = null;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    } else if (req.query && req.query.token) {
      token = String(req.query.token).trim();
    }

    if (!token) {
      return next(new ApiError(401, 'Authentication required. Please log in.'));
    }

    let decoded;
    try {
      decoded = jwt.verify(token, env.jwtSecret);
    } catch (err) {
      return next(new ApiError(401, 'Invalid or expired authentication token'));
    }

    const user = await User.findById(decoded.sub).lean();
    if (!user) {
      return next(new ApiError(401, 'User account not found'));
    }
    if (user.status !== 'ACTIVE') {
      return next(new ApiError(403, `Account is ${user.status.toLowerCase()}. Contact administrator.`));
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Restricts route access to specified roles.
 */
function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new ApiError(403, `Access denied. Required role: ${allowedRoles.join(' or ')}`)
      );
    }
    next();
  };
}

/**
 * Helper to record audit trail entries without blocking main operation.
 */
async function recordAudit(req, { action, resourceType, resourceId = null, details = null }) {
  try {
    await AuditLog.create({
      actor: req?.user?._id || null,
      actorRole: req?.user?.role || 'SYSTEM',
      actorEmail: req?.user?.email || 'system',
      action,
      resourceType,
      resourceId,
      details,
      ipAddress: req?.ip || req?.headers?.['x-forwarded-for'] || null,
    });
  } catch (err) {
    console.error('[audit] Failed to record audit log:', err.message);
  }
}

module.exports = {
  authenticate,
  authorize,
  recordAudit,
};
