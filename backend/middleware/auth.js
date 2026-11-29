const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const { recordAuditLog } = require('../utils/auditLogger');

async function authenticate(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    if (!token) {
      return next(new AppError(401, 'Authentication required.', 'AUTH_REQUIRED'));
    }

    const decoded = jwt.verify(token, env.jwtAccessSecret);
    const user = await User.findById(decoded.sub);
    if (!user) {
      return next(new AppError(401, 'User account not found.', 'USER_NOT_FOUND'));
    }
    if (user.accountStatus === 'suspended') {
      return next(new AppError(403, 'This account has been suspended.', 'ACCOUNT_SUSPENDED'));
    }

    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return next(new AppError(401, 'Access token expired.', 'TOKEN_EXPIRED'));
    }
    return next(new AppError(401, 'Invalid authentication token.', 'INVALID_TOKEN'));
  }
}

function requireRole(...roles) {
  return async (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      await recordAuditLog({
        actorId: req.user?._id || null,
        actorRole: req.user?.role || 'anonymous',
        action: 'UNAUTHORIZED_ROLE_ACCESS',
        resourceType: 'route',
        resourceId: req.originalUrl,
        outcome: 'denied',
        ipAddress: req.ip,
      });
      return next(new AppError(403, 'Insufficient permissions for this resource.', 'FORBIDDEN'));
    }
    next();
  };
}

async function requireVerifiedDoctor(req, _res, next) {
  if (!req.user) {
    return next(new AppError(401, 'Authentication required.', 'AUTH_REQUIRED'));
  }
  if (req.user.role === 'admin') {
    return next();
  }
  if (req.user.role !== 'doctor' || !req.user.doctorVerification?.isVerified) {
    await recordAuditLog({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'UNVERIFIED_DOCTOR_ACCESS',
      resourceType: 'doctor_portal',
      resourceId: req.originalUrl,
      outcome: 'denied',
      ipAddress: req.ip,
    });
    return next(
      new AppError(
        403,
        'Access restricted to administrator-verified physician accounts.',
        'DOCTOR_NOT_VERIFIED'
      )
    );
  }
  next();
}

function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const parsed = schema.safeParse(req[source]);
    if (!parsed.success) {
      const issues = parsed.error.issues.map((i) => ({
        path: i.path.join('.'),
        message: i.message,
      }));
      return next(new AppError(400, issues[0]?.message || 'Validation failed.', 'VALIDATION_ERROR', issues));
    }
    req[source] = parsed.data;
    next();
  };
}

function errorHandler(err, req, res, _next) {
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({
      success: false,
      error: {
        code: 'FILE_TOO_LARGE',
        message: 'Uploaded file exceeds the maximum allowed size (25 MB).',
      },
    });
  }

  const statusCode = err.statusCode || 500;
  const code = err.code || 'INTERNAL_SERVER_ERROR';
  const message =
    statusCode >= 500 && env.nodeEnv === 'production'
      ? 'An unexpected server error occurred.'
      : err.message || 'Server error';

  if (statusCode >= 500) {
    console.error(`[Error ${code}] ${req.method} ${req.originalUrl}:`, err.message);
  }

  res.status(statusCode).json({
    success: false,
    error: {
      code,
      message,
      ...(err.details ? { details: err.details } : {}),
    },
  });
}

module.exports = {
  authenticate,
  requireRole,
  requireVerifiedDoctor,
  validate,
  errorHandler,
};
