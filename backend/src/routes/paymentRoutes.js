const express = require('express');
const { z } = require('zod');
const paymentController = require('../controllers/paymentController');
const { protect, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { uploadImage } = require('../middleware/upload');

const router = express.Router();

const submitProofSchema = z.object({
  billId: z.string().min(12),
  amount: z.coerce.number().min(1).optional(),
  method: z.enum(['UPI', 'Cash', 'BankTransfer', 'Card', 'Cheque', 'Other']).optional().default('UPI'),
  utrNumber: z.string().max(80).optional().default(''),
  paymentDate: z.string().optional(),
  notes: z.string().max(500).optional().default(''),
});

const rejectSchema = z.object({
  reason: z.string().min(2).max(500).optional(),
});

router.use(protect);

router.get('/', paymentController.listPayments);
router.post(
  '/submit',
  uploadImage.single('screenshot'),
  validate(submitProofSchema),
  paymentController.submitPaymentProof
);
router.post(
  '/manual',
  authorize('admin'),
  uploadImage.single('screenshot'),
  validate(submitProofSchema),
  paymentController.recordManualPayment
);
router.get('/:id/receipt', paymentController.downloadPaymentReceipt);
router.get('/:id', paymentController.getPaymentById);
router.patch('/:id/verify', authorize('admin'), paymentController.verifyPayment);
router.patch('/:id/reject', authorize('admin'), validate(rejectSchema), paymentController.rejectPayment);

module.exports = router;
