const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const Notification = require('../models/Notification');
const AppError = require('../utils/AppError');
const { recordAuditLog } = require('../utils/auditLogger');

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function generateTokens(user) {
  const accessToken = jwt.sign(
    { sub: String(user._id), role: user.role },
    env.jwtAccessSecret,
    { expiresIn: env.jwtAccessExpiresIn }
  );
  const refreshToken = jwt.sign(
    { sub: String(user._id), jti: crypto.randomUUID() },
    env.jwtRefreshSecret,
    { expiresIn: env.jwtRefreshExpiresIn }
  );
  return { accessToken, refreshToken };
}

function setRefreshCookie(res, refreshToken, rememberMe = true) {
  const maxAge = rememberMe ? 7 * 24 * 60 * 60 * 1000 : undefined;
  res.cookie('lungscope_refresh', refreshToken, {
    httpOnly: true,
    secure: env.nodeEnv === 'production',
    sameSite: 'lax',
    ...(maxAge ? { maxAge } : {}),
    path: '/api/auth',
  });
}

async function register(req, res, next) {
  try {
    const {
      fullName,
      email,
      password,
      requestDoctorRole,
      licenseNumber,
      specialty,
      institution,
      acceptedTerms,
      acceptedPrivacy,
      acceptedMedicalDisclaimer,
    } = req.body;

    if (!acceptedTerms || !acceptedPrivacy || !acceptedMedicalDisclaimer) {
      return next(
        new AppError(
          400,
          'You must accept the Terms of Service, Privacy Policy, and Medical Disclaimer.',
          'CONSENT_REQUIRED'
        )
      );
    }

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return next(new AppError(409, 'An account with this email already exists.', 'DUPLICATE_EMAIL'));
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const patientReference = `PAT-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    // Never allow self-assignment to admin or instant verified doctor
    const requestedDoctor = Boolean(requestDoctorRole);
    const user = await User.create({
      fullName,
      email: email.toLowerCase(),
      passwordHash,
      role: 'patient',
      accountStatus: 'active',
      patientReference,
      doctorVerification: {
        requestedDoctorAccess: requestedDoctor,
        isVerified: false,
        licenseNumber: requestedDoctor ? licenseNumber || '' : '',
        specialty: requestedDoctor ? specialty || '' : '',
        institution: requestedDoctor ? institution || '' : '',
      },
      consentRecords: [
        { consentType: 'terms_of_service', version: '1.0' },
        { consentType: 'privacy_policy', version: '1.0' },
        { consentType: 'medical_disclaimer', version: '1.0' },
      ],
    });

    const { accessToken, refreshToken } = generateTokens(user);
    await User.updateOne(
      { _id: user._id },
      {
        $push: {
          refreshTokens: {
            tokenHash: hashToken(refreshToken),
            expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          },
        },
      }
    );

    if (requestedDoctor) {
      await Notification.create({
        userId: user._id,
        title: 'Physician Verification Pending',
        message:
          'Your physician access request was recorded and is awaiting administrator review. You currently have patient-level access.',
        type: 'info',
        link: '/dashboard/profile',
      });
    }

    await recordAuditLog({
      actorId: user._id,
      actorRole: user.role,
      action: 'USER_REGISTERED',
      resourceType: 'user',
      resourceId: user._id,
      outcome: 'success',
      details: requestedDoctor ? 'Requested physician verification' : 'Patient registration',
      ipAddress: req.ip,
    });

    setRefreshCookie(res, refreshToken, true);
    res.status(201).json({
      success: true,
      data: {
        user: user.toSafeObject(),
        accessToken,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, password, rememberMe } = req.body;
    const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash +refreshTokens');
    if (!user) {
      await recordAuditLog({
        action: 'LOGIN_FAILED',
        resourceType: 'auth',
        outcome: 'failure',
        details: 'Unknown email',
        ipAddress: req.ip,
      });
      return next(new AppError(401, 'Invalid email or password.', 'INVALID_CREDENTIALS'));
    }

    if (user.accountStatus === 'suspended') {
      return next(new AppError(403, 'Account is suspended. Contact an administrator.', 'ACCOUNT_SUSPENDED'));
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      await recordAuditLog({
        actorId: user._id,
        actorRole: user.role,
        action: 'LOGIN_FAILED',
        resourceType: 'auth',
        outcome: 'failure',
        details: 'Incorrect password',
        ipAddress: req.ip,
      });
      return next(new AppError(401, 'Invalid email or password.', 'INVALID_CREDENTIALS'));
    }

    const { accessToken, refreshToken } = generateTokens(user);
    const activeTokens = (user.refreshTokens || [])
      .filter((t) => t.expiresAt > new Date())
      .slice(-4);
    activeTokens.push({
      tokenHash: hashToken(refreshToken),
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });
    user.refreshTokens = activeTokens;
    await user.save();

    await recordAuditLog({
      actorId: user._id,
      actorRole: user.role,
      action: 'LOGIN_SUCCESS',
      resourceType: 'auth',
      resourceId: user._id,
      outcome: 'success',
      ipAddress: req.ip,
    });

    setRefreshCookie(res, refreshToken, rememberMe !== false);
    res.json({
      success: true,
      data: {
        user: user.toSafeObject(),
        accessToken,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function refresh(req, res, next) {
  try {
    const token = req.cookies?.lungscope_refresh;
    if (!token) {
      return next(new AppError(401, 'Refresh token missing.', 'REFRESH_MISSING'));
    }

    const decoded = jwt.verify(token, env.jwtRefreshSecret);
    const user = await User.findById(decoded.sub).select('+refreshTokens');
    if (!user || user.accountStatus === 'suspended') {
      return next(new AppError(401, 'Session no longer valid.', 'SESSION_INVALID'));
    }

    const tokenHash = hashToken(token);
    const match = (user.refreshTokens || []).find(
      (t) => t.tokenHash === tokenHash && t.expiresAt > new Date()
    );
    if (!match) {
      return next(new AppError(401, 'Refresh token revoked or expired.', 'REFRESH_REVOKED'));
    }

    const { accessToken, refreshToken: nextRefresh } = generateTokens(user);
    user.refreshTokens = user.refreshTokens
      .filter((t) => t.tokenHash !== tokenHash && t.expiresAt > new Date())
      .concat({
        tokenHash: hashToken(nextRefresh),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      });
    await user.save();

    setRefreshCookie(res, nextRefresh, true);
    res.json({
      success: true,
      data: {
        accessToken,
        user: user.toSafeObject(),
      },
    });
  } catch (_err) {
    return next(new AppError(401, 'Invalid or expired refresh token.', 'REFRESH_INVALID'));
  }
}

async function logout(req, res, next) {
  try {
    const token = req.cookies?.lungscope_refresh;
    if (token) {
      try {
        const decoded = jwt.verify(token, env.jwtRefreshSecret);
        await User.updateOne(
          { _id: decoded.sub },
          { $pull: { refreshTokens: { tokenHash: hashToken(token) } } }
        );
      } catch (_ignore) {
        // Ignore expired token on logout
      }
    }
    res.clearCookie('lungscope_refresh', { path: '/api/auth' });
    res.json({ success: true, message: 'Logged out successfully.' });
  } catch (err) {
    next(err);
  }
}

async function forgotPassword(req, res, next) {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email: email.toLowerCase() });
    // Always return generic success message to prevent email enumeration
    let devResetToken = undefined;
    if (user) {
      const rawToken = crypto.randomBytes(24).toString('hex');
      user.resetPasswordTokenHash = hashToken(rawToken);
      user.resetPasswordExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
      await user.save();

      if (env.nodeEnv !== 'production' && !process.env.SMTP_HOST) {
        // Provide token only in non-production when SMTP is unconfigured
        devResetToken = rawToken;
      }

      await recordAuditLog({
        actorId: user._id,
        actorRole: user.role,
        action: 'PASSWORD_RESET_REQUESTED',
        resourceType: 'auth',
        resourceId: user._id,
        outcome: 'success',
        ipAddress: req.ip,
      });
    }

    res.json({
      success: true,
      message:
        'If an account exists for that email, password reset instructions have been prepared.',
      ...(devResetToken ? { devResetToken } : {}),
    });
  } catch (err) {
    next(err);
  }
}

async function resetPassword(req, res, next) {
  try {
    const { token, newPassword } = req.body;
    const tokenHash = hashToken(token);
    const user = await User.findOne({
      resetPasswordTokenHash: tokenHash,
      resetPasswordExpiresAt: { $gt: new Date() },
    }).select('+resetPasswordTokenHash +resetPasswordExpiresAt +refreshTokens');

    if (!user) {
      return next(new AppError(400, 'Reset token is invalid or has expired.', 'INVALID_RESET_TOKEN'));
    }

    user.passwordHash = await bcrypt.hash(newPassword, 12);
    user.resetPasswordTokenHash = null;
    user.resetPasswordExpiresAt = null;
    user.refreshTokens = [];
    await user.save();

    await recordAuditLog({
      actorId: user._id,
      actorRole: user.role,
      action: 'PASSWORD_RESET_COMPLETED',
      resourceType: 'auth',
      resourceId: user._id,
      outcome: 'success',
      ipAddress: req.ip,
    });

    res.json({ success: true, message: 'Password updated successfully. Please log in.' });
  } catch (err) {
    next(err);
  }
}

async function me(req, res) {
  res.json({
    success: true,
    data: { user: req.user.toSafeObject() },
  });
}

module.exports = {
  register,
  login,
  refresh,
  logout,
  forgotPassword,
  resetPassword,
  me,
};
