const express = require('express');
const { z } = require('zod');
const buildingController = require('../controllers/buildingController');
const { protect, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

const createBuildingSchema = z.object({
  name: z.string().min(2).max(120),
  code: z.string().min(1).max(20),
  address: z.string().min(3).max(300),
  city: z.string().max(80).optional().default(''),
  state: z.string().max(80).optional().default(''),
  pincode: z.string().max(12).optional().default(''),
  totalFloors: z.coerce.number().int().min(0).optional().default(1),
  electricityRatePerUnit: z.coerce.number().min(0).optional().default(8),
  waterRatePerUnit: z.coerce.number().min(0).optional().default(40),
  defaultDueDay: z.coerce.number().int().min(1).max(28).optional().default(5),
  amenities: z.array(z.string()).optional().default([]),
  notes: z.string().max(1000).optional().default(''),
  isActive: z.boolean().optional().default(true),
});

const updateBuildingSchema = createBuildingSchema.partial();

const createFloorSchema = z.object({
  floorNumber: z.coerce.number().int(),
  label: z.string().min(1).max(60),
  notes: z.string().max(500).optional().default(''),
});

const updateFloorSchema = createFloorSchema.partial();

router.use(protect, authorize('admin'));

router.get('/', buildingController.listBuildings);
router.post('/', validate(createBuildingSchema), buildingController.createBuilding);
router.get('/:id', buildingController.getBuildingById);
router.patch('/:id', validate(updateBuildingSchema), buildingController.updateBuilding);
router.delete('/:id', buildingController.deleteBuilding);

router.get('/:buildingId/floors', buildingController.listFloors);
router.post('/:buildingId/floors', validate(createFloorSchema), buildingController.createFloor);
router.patch('/:buildingId/floors/:floorId', validate(updateFloorSchema), buildingController.updateFloor);
router.delete('/:buildingId/floors/:floorId', buildingController.deleteFloor);

module.exports = router;
