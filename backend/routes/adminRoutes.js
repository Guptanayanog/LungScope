const express = require('express');
const adminController = require('../controllers/adminController');
const { authenticate, requireRole, validate } = require('../middleware/auth');
const {
  updateUserStatusSchema,
  updateUserRoleSchema,
  assignDoctorSchema,
} = require('../utils/validationSchemas');

const router = express.Router();

router.use(authenticate, requireRole('admin'));

router.get('/dashboard', adminController.getDashboard);
router.get('/users', adminController.listUsers);
router.put('/users/:id/status', validate(updateUserStatusSchema), adminController.updateUserStatus);
router.put('/users/:id/role', validate(updateUserRoleSchema), adminController.updateUserRole);
router.get('/scans', adminController.listAllScans);
router.put('/scans/:id/assign-doctor', validate(assignDoctorSchema), adminController.assignScanDoctor);
router.get('/audit-logs', adminController.getAuditLogs);
router.get('/system-health', adminController.getSystemHealth);
router.put('/config', adminController.updateSystemConfig);

module.exports = router;
