const express = require('express');
const reportController = require('../controllers/reportController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

router.post('/:scanId/generate', reportController.generateReport);
router.get('/', reportController.listReports);
router.get('/:id', reportController.getReport);
router.get('/:id/download', reportController.downloadReport);

module.exports = router;
