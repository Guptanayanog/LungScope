const express = require('express');
const multer = require('multer');
const env = require('../config/env');
const scanController = require('../controllers/scanController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.maxFileSizeBytes,
    files: 1,
  },
});

router.use(authenticate);

router.post('/upload', upload.single('image'), scanController.uploadScan);
router.post('/:id/analyze', scanController.analyzeScan);
router.get('/stats', scanController.getDashboardStats);
router.get('/', scanController.listScans);
router.get('/:id', scanController.getScanById);
router.get('/:id/image/:kind?', scanController.streamScanImage);
router.delete('/:id', scanController.deleteScan);

module.exports = router;
