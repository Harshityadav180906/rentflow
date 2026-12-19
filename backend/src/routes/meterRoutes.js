const express = require('express');
const { z } = require('zod');
const meterController = require('../controllers/meterController');
const { protect, authorize, iotOrAdminAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

const manualReadingSchema = z.object({
  roomId: z.string().min(12),
  utilityType: z.enum(['electricity', 'water']),
  previousReading: z.coerce.number().min(0).optional(),
  currentReading: z.coerce.number().min(0),
  ratePerUnit: z.coerce.number().min(0).optional(),
  billingMonth: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional(),
  readingDate: z.string().optional(),
  notes: z.string().max(500).optional().default(''),
});

// Extensible IoT / Smart Meter endpoint (x-iot-api-key OR Admin JWT)
router.post('/auto-reading', iotOrAdminAuth, meterController.ingestAutoReading);

// Standard authenticated routes
router.use(protect);

router.get('/', meterController.listReadings);
router.get('/latest/:roomId', authorize('admin'), meterController.getLatestByRoom);
router.post('/', authorize('admin'), validate(manualReadingSchema), meterController.createManualReading);
router.delete('/:id', authorize('admin'), meterController.deleteReading);

module.exports = router;
