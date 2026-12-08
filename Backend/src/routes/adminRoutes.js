const express = require('express');
const router = express.Router();
const { protect, authorizeRoles } = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validateMiddleware');
const { objectIdParamSchema } = require('../validators/common.schema');
const { adminVerifyDriverSchema, adminToggleStatusSchema } = require('../validators/ride.schema');
const {
  getDashboardStats,
  getRecentActivity,
  getUsers,
  getDrivers,
  updateVerificationStatus,
  toggleUserStatus,
  getRevenueAnalytics,
  getRides,
  getBookings
} = require('../controllers/adminController');

// Enforce role checks globally on admin router routes
router.use(protect, authorizeRoles('admin'));

router.get('/dashboard-stats', getDashboardStats);
router.get('/recent-activity', getRecentActivity);
router.get('/users', getUsers);
router.get('/drivers', getDrivers);
router.patch(
  '/drivers/:id/verify',
  validate(objectIdParamSchema, 'params'),
  validate(adminVerifyDriverSchema, 'body'),
  updateVerificationStatus
);
router.patch(
  '/users/:id/toggle-status',
  validate(objectIdParamSchema, 'params'),
  validate(adminToggleStatusSchema, 'body'),
  toggleUserStatus
);
router.get('/revenue', getRevenueAnalytics);
router.get('/rides', getRides);
router.get('/bookings', getBookings);

module.exports = router;
