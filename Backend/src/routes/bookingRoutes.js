const express = require('express');
const router = express.Router();
const {
  createBooking,
  getPassengerBookings,
  getBookingById,
  cancelBookingById
} = require('../controllers/rideController');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validateMiddleware');
const { checkIdempotency } = require('../middleware/idempotencyMiddleware');
const { createBookingSchema, cancelBookingSchema } = require('../validators/ride.schema');
const { objectIdParamSchema } = require('../validators/common.schema');

router.post(
  '/',
  protect,
  authorizeRoles('passenger'),
  checkIdempotency(false),
  validate(createBookingSchema, 'body'),
  createBooking
);

router.get('/', protect, authorizeRoles('passenger'), getPassengerBookings);

router.get('/:id', protect, validate(objectIdParamSchema, 'params'), getBookingById);

router.patch(
  '/:id/cancel',
  protect,
  authorizeRoles('passenger'),
  validate(objectIdParamSchema, 'params'),
  validate(cancelBookingSchema, 'body'),
  cancelBookingById
);

router.delete(
  '/:id',
  protect,
  authorizeRoles('passenger'),
  validate(objectIdParamSchema, 'params'),
  validate(cancelBookingSchema, 'body'),
  cancelBookingById
);

module.exports = router;
