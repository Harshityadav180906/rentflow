const express = require('express');
const { z } = require('zod');
const tenantController = require('../controllers/tenantController');
const { protect, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { uploadDocument } = require('../middleware/upload');

const router = express.Router();

const emergencyContactSchema = z.object({
  name: z.string().max(100).optional().default(''),
  relation: z.string().max(60).optional().default(''),
  phone: z.string().max(20).optional().default(''),
});

const createTenantSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email(),
  phone: z.string().max(20).optional().default(''),
  password: z.string().min(6).max(100),
  roomId: z.string().min(12),
  moveInDate: z.string().optional(),
  rentAmount: z.coerce.number().min(0).optional(),
  securityDeposit: z.coerce.number().min(0).optional(),
  dueDay: z.coerce.number().int().min(1).max(28).optional(),
  electricityRateOverride: z.union([z.coerce.number().min(0), z.literal(''), z.null()]).optional(),
  waterRateOverride: z.union([z.coerce.number().min(0), z.literal(''), z.null()]).optional(),
  emergencyContact: emergencyContactSchema.optional(),
  idType: z
    .enum(['Aadhaar', 'PAN', 'Passport', 'VoterID', 'DrivingLicense', 'Other'])
    .optional(),
  idNumber: z.string().max(60).optional().default(''),
  notes: z.string().max(1000).optional().default(''),
});

const policeVerificationSchema = z.object({
  status: z.enum(['Pending', 'Submitted', 'Verified', 'Rejected']),
  remarks: z.string().max(500).optional(),
});

router.use(protect);

// Tenant self profile
router.get('/me', authorize('tenant'), tenantController.getMyProfile);

// Document upload allowed for admin or owning tenant (checked inside controller)
router.post(
  '/:id/documents/:docType',
  uploadDocument.single('file'),
  tenantController.uploadDocument
);

// Detail view allowed for admin or owning tenant (checked inside controller)
router.get('/:id', tenantController.getTenantById);

// Admin-only routes
router.get('/', authorize('admin'), tenantController.listTenants);
router.post('/', authorize('admin'), validate(createTenantSchema), tenantController.createTenant);
router.patch('/:id', authorize('admin'), tenantController.updateTenant);
router.patch(
  '/:id/police-verification',
  authorize('admin'),
  validate(policeVerificationSchema),
  tenantController.updatePoliceVerification
);
router.delete('/:id', authorize('admin'), tenantController.deactivateTenant);

module.exports = router;
