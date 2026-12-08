const mongoose = require('mongoose');
const rideService = require('../services/rideService');
const Ride = require('../models/Ride');
const User = require('../models/User');
const Booking = require('../models/Booking');
const Payment = require('../models/Payment');
const Notification = require('../models/Notification');
const AppError = require('../utils/AppError');
const { delCache } = require('../utils/cache');

// Helper to extract canonical string user ID (supports plain mock objects without Mongoose .id virtual)
const getActorId = (user) => String(user?.id || user?._id || '');

// @desc    Create a new ride pool
// @route   POST /api/rides
// @access  Private (Driver only)
const createRide = async (req, res) => {
  const ride = await rideService.createRide(req.body, getActorId(req.user), req.user);
  res.status(201).json({
    success: true,
    ride
  });
};

// @desc    Get all active ride pools (Cache-Aside)
// @route   GET /api/rides
// @access  Private
const getAllRides = async (req, res) => {
  const { rides, _fromCache } = await rideService.getAllActiveRides();
  res.setHeader('X-Cache', _fromCache ? 'HIT' : 'MISS');
  res.status(200).json({
    success: true,
    cache: _fromCache ? 'hit' : 'miss',
    rides
  });
};

// @desc    Join an active ride pool (Atomic & Transactional)
// @route   POST /api/rides/:id/join
// @access  Private (Passenger only)
const joinRide = async (req, res) => {
  const seats = req.body?.seatsBooked !== undefined ? Number(req.body.seatsBooked) : 1;
  const { ride, booking, payment } = await rideService.bookSeats(req.params.id, getActorId(req.user), seats);
  res.status(200).json({
    success: true,
    message: 'Joined ride pool successfully',
    ride,
    booking,
    payment
  });
};

// @desc    Get rides created by the logged-in driver
// @route   GET /api/rides/driver/my-rides
// @access  Private (Driver only)
const getDriverRides = async (req, res) => {
  const rides = await rideService.getDriverRides(getActorId(req.user));
  res.status(200).json({
    success: true,
    rides
  });
};

// @desc    Get driver passenger manifest
// @route   GET /api/rides/driver/manifest
// @access  Private (Driver only)
const getDriverManifest = async (req, res) => {
  const manifest = await rideService.getDriverManifest(getActorId(req.user));
  res.status(200).json({
    success: true,
    manifest
  });
};

// @desc    Get rides joined by the logged-in passenger
// @route   GET /api/rides/passenger/bookings
// @access  Private (Passenger only)
const getPassengerBookings = async (req, res) => {
  const bookings = await rideService.getPassengerBookings(getActorId(req.user));
  res.status(200).json({
    success: true,
    bookings
  });
};

// @desc    Start a ride trip (Driver only)
// @route   PATCH /api/rides/:id/start
// @access  Private (Driver only)
const startRide = async (req, res) => {
  const ride = await rideService.startRide(req.params.id, getActorId(req.user));
  res.status(200).json({
    success: true,
    message: 'Trip started successfully',
    ride
  });
};

// @desc    Complete a ride trip (Driver only)
// @route   PATCH /api/rides/:id/complete
// @access  Private (Driver only)
const completeRide = async (req, res) => {
  const ride = await rideService.completeRide(req.params.id, getActorId(req.user));
  res.status(200).json({
    success: true,
    message: 'Trip completed successfully',
    ride
  });
};

// @desc    Cancel a ride pool (Driver only)
// @route   PATCH /api/rides/:id/cancel
// @access  Private (Driver only)
const cancelRide = async (req, res) => {
  const ride = await rideService.cancelRideByDriver(req.params.id, getActorId(req.user), req.body?.reason);
  res.status(200).json({
    success: true,
    message: 'Ride pool cancelled successfully',
    ride
  });
};

// @desc    Leave a ride pool / cancel booking
// @route   POST /api/rides/:id/leave
// @access  Private (Passenger only)
const leaveRide = async (req, res) => {
  const { booking, ride } = await rideService.cancelBooking(
    req.params.id,
    getActorId(req.user),
    req.body?.reason || 'Cancelled by passenger'
  );
  res.status(200).json({
    success: true,
    message: 'Left ride pool successfully',
    booking,
    ride
  });
};

// @desc    Remove a passenger from a ride pool (Driver only)
// @route   POST /api/rides/:id/remove-passenger
// @access  Private (Driver only)
const removePassenger = async (req, res) => {
  const { passengerId, reason } = req.body;
  if (!passengerId) {
    throw new AppError('Passenger ID is required to remove passenger', 400);
  }
  const ride = await rideService.removePassenger(req.params.id, getActorId(req.user), passengerId, reason);
  res.status(200).json({
    success: true,
    message: 'Passenger removed from ride pool successfully',
    ride
  });
};

// @desc    Search active ride pools with filters
// @route   GET /api/rides/search
// @access  Private
const searchRides = async (req, res) => {
  const {
    pickup,
    drop,
    date,
    passengers = 1,
    minPrice,
    maxPrice,
    vehicleType,
    rating,
    verifiedOnly,
    instantOnly,
    femaleFriendlyOnly,
    acFilter,
    timeRange
  } = req.query;

  const filter = { status: 'active' };

  if (pickup) {
    filter.pickupLocation = { $regex: pickup, $options: 'i' };
  }
  if (drop) {
    filter.dropLocation = { $regex: drop, $options: 'i' };
  }
  if (date) {
    filter.departureDate = date;
  }

  const requiredSeats = Number(passengers) || 1;
  filter.availableSeats = { $gte: requiredSeats };

  if (minPrice || maxPrice) {
    const priceQuery = {};
    if (minPrice) priceQuery.$gte = Number(minPrice);
    if (maxPrice) priceQuery.$lte = Number(maxPrice);
    filter.pricePerSeat = priceQuery;
  }

  if (vehicleType) {
    const types = Array.isArray(vehicleType) ? vehicleType : vehicleType.split(',');
    filter.vehicleType = { $in: types.map(t => new RegExp(`^${t.trim()}$`, 'i')) };
  }

  if (verifiedOnly === 'true') {
    filter.isVerifiedDriver = true;
  }

  if (instantOnly === 'true') {
    filter.instantBooking = true;
  }

  if (femaleFriendlyOnly === 'true') {
    filter.femaleFriendly = true;
  }

  if (acFilter) {
    filter.acService = acFilter === 'ac';
  }

  let rides = await Ride.find(filter)
    .populate('driver', 'fullName vehicleName vehicleNumber isVerified verificationStatus averageRating reviewCount')
    .sort({ departureTime: 1 })
    .lean();

  if (rating) {
    const minRatingNum = Number(rating);
    rides = rides.filter((ride) => {
      const rRating = ride.driver?.averageRating ?? ride.driverRating;
      return typeof rRating === 'number' && rRating >= minRatingNum;
    });
  }

  const timeToMinutes = (timeStr) => {
    if (!timeStr) return 0;
    const clean = timeStr.trim().toUpperCase();
    const match = clean.match(/^(\d+):(\d+)\s*(AM|PM)?$/);
    if (!match) return 0;
    let hours = parseInt(match[1], 10);
    const minutes = parseInt(match[2], 10);
    const meridian = match[3];
    
    if (meridian === 'PM' && hours < 12) hours += 12;
    if (meridian === 'AM' && hours === 12) hours = 0;
    return hours * 60 + minutes;
  };

  if (timeRange) {
    const ranges = Array.isArray(timeRange) ? timeRange : timeRange.split(',');
    rides = rides.filter(ride => {
      const minutes = timeToMinutes(ride.departureTime);
      return ranges.some(range => {
        if (range === 'morning') return minutes >= 360 && minutes < 720;
        if (range === 'afternoon') return minutes >= 720 && minutes < 1080;
        if (range === 'evening') return minutes >= 1080 && minutes < 1440;
        if (range === 'night') return minutes >= 0 && minutes < 360;
        return true;
      });
    });
  }

  if (req.user && req.user.role === 'passenger' && pickup && drop) {
    await User.findByIdAndUpdate(req.user.id, {
      $push: {
        recentSearches: {
          $each: [{
            pickup,
            dropoff: drop,
            date: date || '',
            passengers: requiredSeats,
            searchedAt: new Date()
          }],
          $slice: -5
        }
      }
    });
  }

  res.status(200).json({
    success: true,
    rides
  });
};

// @desc    Find nearby active rides using MongoDB $near operator
// @route   GET /api/rides/nearby
// @access  Private
const getNearbyRides = async (req, res) => {
  const { latitude, longitude, radiusKm, limit } = req.query;
  const rides = await rideService.getNearbyRides({
    latitude: Number(latitude),
    longitude: Number(longitude),
    radiusKm: Number(radiusKm) || 5,
    limit: Number(limit) || 10
  });

  res.status(200).json({
    success: true,
    count: rides.length,
    rides
  });
};

// @desc    Find rides within a circular area using MongoDB $geoWithin operator
// @route   GET /api/rides/within
// @access  Private
const getRidesWithinArea = async (req, res) => {
  const { latitude, longitude, radiusKm, limit } = req.query;
  const rides = await rideService.getRidesWithinArea({
    latitude: Number(latitude),
    longitude: Number(longitude),
    radiusKm: Number(radiusKm) || 5,
    limit: Number(limit) || 10
  });

  res.status(200).json({
    success: true,
    count: rides.length,
    rides
  });
};

// @desc    Get single ride by ID with driver info (Cache-Aside)
// @route   GET /api/rides/:id
// @access  Private
const getRideById = async (req, res) => {
  const { ride, _fromCache } = await rideService.getRideById(req.params.id);
  res.setHeader('X-Cache', _fromCache ? 'HIT' : 'MISS');
  res.status(200).json({
    success: true,
    cache: _fromCache ? 'hit' : 'miss',
    ride
  });
};

// @desc    Create a ride booking with server-authoritative fare & atomic seat lock
// @route   POST /api/bookings
// @access  Private (Passenger only)
const createBooking = async (req, res) => {
  const { rideId, seatsBooked, meetingInstructions } = req.body;
  const seats = Number(seatsBooked) || 1;
  const { ride, booking, payment } = await rideService.bookSeats(
    rideId,
    getActorId(req.user),
    seats,
    meetingInstructions || ''
  );

  res.status(201).json({
    success: true,
    message: 'Booking confirmed',
    booking,
    ride,
    payment
  });
};

// @desc    Get booking detail (Owner passenger, ride driver, or admin only)
// @route   GET /api/bookings/:id
// @access  Private
const getBookingById = async (req, res) => {
  const booking = await rideService.getBookingById(req.params.id, req.user);
  res.status(200).json({
    success: true,
    booking
  });
};

// @desc    Cancel booking by ID (Passenger owner)
// @route   PATCH /api/bookings/:id/cancel | DELETE /api/bookings/:id
// @access  Private (Passenger only)
const cancelBookingById = async (req, res) => {
  const { booking, ride } = await rideService.cancelBooking(
    req.params.id,
    getActorId(req.user),
    req.body?.reason
  );
  res.status(200).json({
    success: true,
    message: 'Booking cancelled and seats restored',
    booking,
    ride
  });
};

// @desc    Bookmark or save a ride for later
// @route   POST /api/rides/save
// @access  Private (Passenger only)
const saveRide = async (req, res) => {
  const { rideId } = req.body;

  const user = await User.findById(req.user.id);
  if (!user) {
    throw new AppError('User account not found', 404);
  }

  const rideExists = await Ride.findById(rideId);
  if (!rideExists) {
    throw new AppError('Ride pool not found', 404);
  }

  const alreadySaved = user.savedRides.some(id => id.toString() === rideId);
  if (alreadySaved) {
    user.savedRides = user.savedRides.filter(id => id.toString() !== rideId);
    await user.save();
    return res.status(200).json({
      success: true,
      isSaved: false,
      message: 'Ride removed from saved list'
    });
  } else {
    user.savedRides.push(rideId);
    await user.save();
    return res.status(200).json({
      success: true,
      isSaved: true,
      message: 'Ride saved successfully'
    });
  }
};

// @desc    Get saved rides list
// @route   GET /api/passenger/saved-rides
// @access  Private (Passenger only)
const getSavedRides = async (req, res) => {
  const user = await User.findById(req.user.id)
    .populate({
      path: 'savedRides',
      populate: { path: 'driver', select: 'fullName vehicleName vehicleNumber verificationStatus isVerified averageRating reviewCount' }
    })
    .lean();

  if (!user) {
    throw new AppError('User account not found', 404);
  }

  res.status(200).json({
    success: true,
    savedRides: user.savedRides || []
  });
};

// @desc    Get user's recent searches
// @route   GET /api/passenger/recent-searches
// @access  Private (Passenger only)
const getRecentSearches = async (req, res) => {
  const user = await User.findById(req.user.id).select('recentSearches').lean();
  if (!user) {
    throw new AppError('User account not found', 404);
  }

  res.status(200).json({
    success: true,
    recentSearches: user.recentSearches || []
  });
};

// @desc    Find best matched rides using multi-factor scoring
// @route   POST /api/rides/match
// @access  Private
const findMatchedRides = async (req, res) => {
  const rideMatchingService = require('../services/rideMatchingService');
  const {
    pickupLatitude,
    pickupLongitude,
    dropLatitude,
    dropLongitude,
    departureDate,
    requestedSeats,
    maxRadiusKm
  } = req.body;

  if (pickupLatitude === undefined || pickupLongitude === undefined) {
    throw new AppError('pickupLatitude and pickupLongitude are required in request body', 400);
  }

  const matches = await rideMatchingService.findBestMatches({
    pickupLatitude,
    pickupLongitude,
    dropLatitude,
    dropLongitude,
    departureDate,
    requestedSeats: requestedSeats || 1,
    maxRadiusKm: maxRadiusKm || 20
  });

  res.status(200).json({
    success: true,
    count: matches.length,
    matches
  });
};

module.exports = {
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
  createBooking,
  getBookingById,
  cancelBookingById,
  saveRide,
  getSavedRides,
  getRecentSearches,
  findMatchedRides
};

