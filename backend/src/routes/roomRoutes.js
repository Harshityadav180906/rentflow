const express = require('express');
const { z } = require('zod');
const roomController = require('../controllers/roomController');
const { protect, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

const createRoomSchema = z.object({
  building: z.string().min(12),
  floor: z.string().min(12),
  roomNumber: z.string().min(1).max(30),
  type: z
    .enum(['1RK', '1BHK', '2BHK', '3BHK', 'PG-Single', 'PG-Double', 'Commercial', 'Other'])
    .optional()
    .default('1BHK'),
  areaSqFt: z.coerce.number().min(0).optional().default(0),
  baseRent: z.coerce.number().min(0),
  securityDeposit: z.coerce.number().min(0).optional().default(0),
  status: z.enum(['Occupied', 'Vacant', 'Maintenance']).optional().default('Vacant'),
  electricityMeterId: z.string().max(60).optional().or(z.literal('')),
  waterMeterId: z.string().max(60).optional().or(z.literal('')),
  lastElectricityReading: z.coerce.number().min(0).optional().default(0),
  lastWaterReading: z.coerce.number().min(0).optional().default(0),
  electricityRatePerUnit: z.coerce.number().min(0).nullable().optional(),
  waterRatePerUnit: z.coerce.number().min(0).nullable().optional(),
  amenities: z.array(z.string()).optional().default([]),
  notes: z.string().max(1000).optional().default(''),
});

const updateRoomSchema = createRoomSchema.partial();

router.use(protect, authorize('admin'));

router.get('/', roomController.listRooms);
router.post('/', validate(createRoomSchema), roomController.createRoom);
router.get('/:id', roomController.getRoomById);
router.patch('/:id', validate(updateRoomSchema), roomController.updateRoom);
router.delete('/:id', roomController.deleteRoom);

module.exports = router;
