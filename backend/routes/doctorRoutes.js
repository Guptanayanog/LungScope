const express = require('express');
const doctorController = require('../controllers/doctorController');
const { authenticate, requireVerifiedDoctor, validate } = require('../middleware/auth');
const { doctorReviewSchema } = require('../utils/validationSchemas');

const router = express.Router();

router.use(authenticate, requireVerifiedDoctor);

router.get('/patients', doctorController.getAuthorizedPatients);
router.get('/scans', doctorController.getAssignedScans);
router.post('/reviews', validate(doctorReviewSchema), doctorController.submitReview);
router.get('/reviews', doctorController.getReviews);

module.exports = router;
