const express = require('express');
const settingsController = require('../controllers/settingsController');
const { protect, authorize } = require('../middleware/auth');
const { uploadImage } = require('../middleware/upload');

const router = express.Router();

router.use(protect);

router.get('/payment-info', settingsController.getPaymentInfo);
router.get('/', authorize('admin'), settingsController.getSettings);
router.patch('/', authorize('admin'), settingsController.updateSettings);
router.post('/upi-qr', authorize('admin'), uploadImage.single('qr'), settingsController.uploadUpiQr);

module.exports = router;
