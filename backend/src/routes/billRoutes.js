const express = require('express');
const { z } = require('zod');
const billController = require('../controllers/billController');
const { protect, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

const generateBatchSchema = z.object({
  billingMonth: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional(),
  buildingId: z.string().optional().nullable(),
  sendNotification: z.boolean().optional().default(true),
});

const generateSingleSchema = z.object({
  tenantId: z.string().min(12),
  billingMonth: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional(),
  dueDate: z.string().optional(),
  electricity: z
    .object({
      previousReading: z.coerce.number().min(0).optional(),
      currentReading: z.coerce.number().min(0).optional(),
      units: z.coerce.number().min(0).optional(),
      ratePerUnit: z.coerce.number().min(0).optional(),
      amount: z.coerce.number().min(0),
    })
    .optional()
    .nullable(),
  water: z
    .object({
      previousReading: z.coerce.number().min(0).optional(),
      currentReading: z.coerce.number().min(0).optional(),
      units: z.coerce.number().min(0).optional(),
      ratePerUnit: z.coerce.number().min(0).optional(),
      amount: z.coerce.number().min(0),
    })
    .optional()
    .nullable(),
  otherCharges: z
    .array(z.object({ label: z.string().min(1), amount: z.coerce.number().min(0) }))
    .optional(),
  lateFee: z.coerce.number().min(0).optional(),
  discount: z.coerce.number().min(0).optional(),
  notes: z.string().max(1000).optional(),
  sendNotification: z.boolean().optional().default(true),
});

router.use(protect);

router.get('/', billController.listBills);
router.post('/generate', authorize('admin'), validate(generateBatchSchema), billController.generateMonthlyBills);
router.post('/run-reminders', authorize('admin'), billController.triggerReminders);
router.post('/', authorize('admin'), validate(generateSingleSchema), billController.generateSingleBill);
router.get('/tenant/:tenantId', billController.getBillsByTenant);
router.get('/:id/receipt', billController.downloadReceipt);
router.get('/:id', billController.getBillById);
router.patch('/:id', authorize('admin'), billController.updateBill);
router.patch('/:id/waive', authorize('admin'), billController.waiveBill);

module.exports = router;
