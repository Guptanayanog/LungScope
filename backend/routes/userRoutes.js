const express = require('express');
const userController = require('../controllers/userController');
const { authenticate, validate } = require('../middleware/auth');
const { updateProfileSchema } = require('../utils/validationSchemas');

const router = express.Router();

router.use(authenticate);

router.get('/profile', userController.getProfile);
router.put('/profile', validate(updateProfileSchema), userController.updateProfile);
router.delete('/account', userController.deleteAccount);

router.get('/notifications', userController.getNotifications);
router.put('/notifications/read-all', userController.markAllNotificationsRead);
router.put('/notifications/:id/read', userController.markNotificationRead);

module.exports = router;
