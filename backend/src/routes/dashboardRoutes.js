const express = require('express');
const dashboardController = require('../controllers/dashboardController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.get('/admin', authorize('admin'), dashboardController.getAdminDashboard);
router.get('/tenant', authorize('tenant'), dashboardController.getTenantDashboard);

module.exports = router;
