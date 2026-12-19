const express = require('express');
const { z } = require('zod');
const ticketController = require('../controllers/ticketController');
const { protect, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { uploadImages } = require('../middleware/upload');

const router = express.Router();

const createTicketSchema = z.object({
  category: z.enum(['Plumbing', 'Electrical', 'Wi-Fi', 'Other']),
  priority: z.enum(['Low', 'Medium', 'High', 'Urgent']).optional().default('Medium'),
  title: z.string().min(3).max(140),
  description: z.string().min(5).max(2000),
  tenantId: z.string().optional(),
});

const updateStatusSchema = z.object({
  status: z.enum(['Open', 'In Progress', 'Resolved']).optional(),
  priority: z.enum(['Low', 'Medium', 'High', 'Urgent']).optional(),
  adminNotes: z.string().max(1000).optional(),
  resolutionNote: z.string().max(1000).optional(),
});

router.use(protect);

router.get('/', ticketController.listTickets);
router.post(
  '/',
  uploadImages.array('photos', 5),
  validate(createTicketSchema),
  ticketController.createTicket
);
router.get('/:id', ticketController.getTicketById);
router.patch(
  '/:id/status',
  authorize('admin'),
  validate(updateStatusSchema),
  ticketController.updateTicketStatus
);
router.delete('/:id', ticketController.deleteTicket);

module.exports = router;
