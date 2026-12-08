const express = require('express');
const router = express.Router();
const {
  createReport,
  getMyReports,
  getReportById,
  getAdminReports,
  updateAdminReport
} = require('../controllers/reportController');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validateMiddleware');
const { objectIdParamSchema } = require('../validators/common.schema');
const { createReportSchema, updateReportAdminSchema } = require('../validators/ride.schema');

router.post('/', protect, authorizeRoles('passenger', 'driver'), validate(createReportSchema, 'body'), createReport);
router.get('/my', protect, authorizeRoles('passenger', 'driver'), getMyReports);
router.get('/admin/queue', protect, authorizeRoles('admin'), getAdminReports);
router.patch('/:id/admin', protect, authorizeRoles('admin'), validate(objectIdParamSchema, 'params'), validate(updateReportAdminSchema, 'body'), updateAdminReport);
router.get('/:id', protect, validate(objectIdParamSchema, 'params'), getReportById);

module.exports = router;
