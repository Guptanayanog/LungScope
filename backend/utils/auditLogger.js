const AuditLog = require('../models/AuditLog');

async function recordAuditLog({
  actorId = null,
  actorRole = 'anonymous',
  action,
  resourceType,
  resourceId = null,
  outcome = 'success',
  details = '',
  ipAddress = '',
}) {
  try {
    await AuditLog.create({
      actorId,
      actorRole,
      action,
      resourceType,
      resourceId: resourceId ? String(resourceId) : null,
      outcome,
      details: String(details || '').slice(0, 500),
      ipAddress: ipAddress || '',
      timestamp: new Date(),
    });
  } catch (err) {
    // Never crash request handling on audit write failure, but log error server-side
    console.error('AuditLog write error:', err.message);
  }
}

module.exports = { recordAuditLog };
