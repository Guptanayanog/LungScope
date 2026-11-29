const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Scan = require('../models/Scan');
const Report = require('../models/Report');
const Notification = require('../models/Notification');
const storageService = require('../services/storageService');
const AppError = require('../utils/AppError');
const { recordAuditLog } = require('../utils/auditLogger');

async function getProfile(req, res) {
  res.json({
    success: true,
    data: { user: req.user.toSafeObject() },
  });
}

async function updateProfile(req, res, next) {
  try {
    const { fullName, profile, currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id).select('+passwordHash');
    if (!user) {
      return next(new AppError(404, 'User not found.', 'USER_NOT_FOUND'));
    }

    if (fullName) user.fullName = fullName;
    if (profile) {
      user.profile = {
        phone: profile.phone ?? user.profile?.phone ?? '',
        dateOfBirth: profile.dateOfBirth ?? user.profile?.dateOfBirth ?? '',
        gender: profile.gender ?? user.profile?.gender ?? '',
        bio: profile.bio ?? user.profile?.bio ?? '',
      };
    }

    if (newPassword) {
      if (!currentPassword) {
        return next(
          new AppError(400, 'Current password is required to change your password.', 'CURRENT_PASSWORD_REQUIRED')
        );
      }
      const match = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!match) {
        return next(new AppError(400, 'Current password is incorrect.', 'INVALID_CURRENT_PASSWORD'));
      }
      user.passwordHash = await bcrypt.hash(newPassword, 12);
    }

    await user.save();

    await recordAuditLog({
      actorId: user._id,
      actorRole: user.role,
      action: 'PROFILE_UPDATED',
      resourceType: 'user',
      resourceId: user._id,
      outcome: 'success',
      ipAddress: req.ip,
    });

    res.json({
      success: true,
      data: { user: user.toSafeObject() },
    });
  } catch (err) {
    next(err);
  }
}

async function deleteAccount(req, res, next) {
  try {
    const userId = req.user._id;
    const scans = await Scan.find({ userId });
    const reports = await Report.find({ userId });

    for (const scan of scans) {
      await storageService.deleteFile(scan.imageStorageKey, 'upload');
      await storageService.deleteFile(scan.heatmapStorageKey, 'upload');
      await storageService.deleteFile(scan.heatmapOverlayStorageKey, 'upload');
    }
    for (const report of reports) {
      await storageService.deleteFile(report.reportStorageKey, 'report');
    }

    await Report.deleteMany({ userId });
    await Scan.deleteMany({ userId });
    await Notification.deleteMany({ userId });
    await User.deleteOne({ _id: userId });

    res.clearCookie('lungscope_refresh', { path: '/api/auth' });
    await recordAuditLog({
      actorId: userId,
      actorRole: req.user.role,
      action: 'ACCOUNT_DELETED',
      resourceType: 'user',
      resourceId: userId,
      outcome: 'success',
      ipAddress: req.ip,
    });

    res.json({ success: true, message: 'Account and associated records deleted.' });
  } catch (err) {
    next(err);
  }
}

async function getNotifications(req, res, next) {
  try {
    const notifications = await Notification.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(25);
    const unreadCount = await Notification.countDocuments({ userId: req.user._id, read: false });
    res.json({
      success: true,
      data: { notifications, unreadCount },
    });
  } catch (err) {
    next(err);
  }
}

async function markNotificationRead(req, res, next) {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { read: true },
      { new: true }
    );
    if (!notification) {
      return next(new AppError(404, 'Notification not found.', 'NOT_FOUND'));
    }
    res.json({ success: true, data: { notification } });
  } catch (err) {
    next(err);
  }
}

async function markAllNotificationsRead(req, res, next) {
  try {
    await Notification.updateMany({ userId: req.user._id, read: false }, { read: true });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getProfile,
  updateProfile,
  deleteAccount,
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
};
