const express = require('express');
const router = express.Router();
const {
  createRide,
  getAllRides,
  joinRide,
  getDriverRides,
  getDriverManifest,
  getPassengerBookings,
  startRide,
  completeRide,
  cancelRide,
  leaveRide,
  removePassenger,
  searchRides,
  getNearbyRides,
  getRidesWithinArea,
  getRideById,
  saveRide,
  findMatchedRides
} = require('../controllers/rideController');
const { protect, authorizeRoles, requireVerifiedDriver } = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validateMiddleware');
const { checkIdempotency } = require('../middleware/idempotencyMiddleware');
const {
  createRideSchema,
  joinRideBodySchema,
  cancelBookingSchema,
  cancelRideSchema,
  searchRideSchema,
  nearbyRideQuerySchema
} = require('../validators/ride.schema');
const { objectIdParamSchema } = require('../validators/common.schema');

// NOTE: Non-parameterized routes registered FIRST to prevent route parameter collision (Express matches top-to-bottom)

// @route   POST /api/rides/match
// @desc    Find best matched rides using multi-factor scoring
// @access  Private
router.post('/match', protect, findMatchedRides);

// @route   GET /api/rides/search
// @desc    Search active ride pools with filters
// @access  Private
router.get('/search', protect, validate(searchRideSchema, 'query'), searchRides);

// @route   GET /api/rides/nearby
// @desc    Find active ride pools near coordinates using $near ($maxDistance)
// @access  Private
router.get('/nearby', protect, validate(nearbyRideQuerySchema, 'query'), getNearbyRides);

// @route   GET /api/rides/within
// @desc    Find active ride pools within radius using $geoWithin ($centerSphere)
// @access  Private
router.get('/within', protect, validate(nearbyRideQuerySchema, 'query'), getRidesWithinArea);

// @route   POST /api/rides/save
// @desc    Bookmark or save a ride
// @access  Private (Passenger only)
router.post('/save', protect, authorizeRoles('passenger'), saveRide);

// @route   GET /api/rides/driver/my-rides
// @desc    Get rides created by the logged-in driver
// @access  Private (Driver only)
router.get('/driver/my-rides', protect, authorizeRoles('driver'), getDriverRides);

// @route   GET /api/rides/driver/manifest
// @desc    Get authoritative passenger manifest for logged-in driver
// @access  Private (Driver only)
router.get('/driver/manifest', protect, authorizeRoles('driver'), getDriverManifest);

// @route   GET /api/rides/passenger/bookings
// @desc    Get bookings joined by the logged-in passenger
// @access  Private (Passenger only)
router.get('/passenger/bookings', protect, authorizeRoles('passenger'), getPassengerBookings);

// @route   POST /api/rides
// @desc    Create a new ride pool
// @access  Private (Verified Driver only)
router.post(
  '/',
  protect,
  authorizeRoles('driver'),
  requireVerifiedDriver,
  validate(createRideSchema, 'body'),
  createRide
);

// @route   GET /api/rides
// @desc    Get all active ride pools
// @access  Private (All authenticated users)
router.get('/', protect, getAllRides);

// @route   POST /api/rides/:id/remove-passenger
// @desc    Remove a passenger from a ride pool (Driver only)
// @access  Private (Driver only)
router.post('/:id/remove-passenger', protect, authorizeRoles('driver'), validate(objectIdParamSchema, 'params'), removePassenger);

// @route   POST /api/rides/:id/join
// @desc    Join an active ride pool (Transactional & Idempotent)
// @access  Private (Passenger only)
router.post(
  '/:id/join',
  protect,
  authorizeRoles('passenger'),
  validate(objectIdParamSchema, 'params'),
  checkIdempotency(false),
  validate(joinRideBodySchema, 'body'),
  joinRide
);

// @route   POST /api/rides/:id/leave
// @desc    Leave a joined ride pool
// @access  Private (Passenger only)
router.post(
  '/:id/leave',
  protect,
  authorizeRoles('passenger'),
  validate(objectIdParamSchema, 'params'),
  validate(cancelBookingSchema, 'body'),
  leaveRide
);

// @route   PATCH /api/rides/:id/start
// @desc    Start a scheduled ride trip
// @access  Private (Driver only)
router.patch('/:id/start', protect, authorizeRoles('driver'), validate(objectIdParamSchema, 'params'), startRide);

// @route   PATCH /api/rides/:id/complete
// @desc    Complete an active/in-progress ride trip
// @access  Private (Driver only)
router.patch('/:id/complete', protect, authorizeRoles('driver'), validate(objectIdParamSchema, 'params'), completeRide);

// @route   PATCH /api/rides/:id/cancel
// @desc    Cancel a ride pool
// @access  Private (Driver only)
router.patch(
  '/:id/cancel',
  protect,
  authorizeRoles('driver'),
  validate(objectIdParamSchema, 'params'),
  validate(cancelRideSchema, 'body'),
  cancelRide
);

// @route   GET /api/rides/:id
// @desc    Get single ride pool by ID
// @access  Private
router.get('/:id', protect, validate(objectIdParamSchema, 'params'), getRideById);

module.exports = router;
