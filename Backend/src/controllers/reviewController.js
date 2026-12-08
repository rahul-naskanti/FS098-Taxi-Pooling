const Booking = require('../models/Booking');
const Ride = require('../models/Ride');
const Driver = require('../models/Driver');
const Review = require('../models/Review');
const notificationService = require('../services/notificationService');
const cache = require('../utils/cache');
const AppError = require('../utils/AppError');

const getActorId = (user) => String(user?.id || user?._id || '');

// @desc    Submit one driver review per completed booking
// @route   POST /api/reviews
// @access  Private (Passenger only)
const createReview = async (req, res) => {
  const passengerId = getActorId(req.user);
  const { bookingId, rating, review = '' } = req.body;

  const booking = await Booking.findById(bookingId);
  if (!booking) {
    throw new AppError('Booking not found', 404);
  }

  if (booking.passenger.toString() !== passengerId) {
    throw new AppError('Forbidden: You can only review your own completed bookings', 403);
  }

  let rideCompleted = booking.bookingStatus === 'completed';
  if (!rideCompleted && booking.ride) {
    const rideDoc = await Ride.findById(booking.ride).select('status').lean();
    if (rideDoc && rideDoc.status === 'completed' && booking.bookingStatus !== 'cancelled') {
      rideCompleted = true;
    }
  }

  if (!rideCompleted) {
    throw new AppError('Reviews can only be submitted after the trip is completed', 400);
  }

  const existingReview = await Review.findOne({ booking: booking._id });
  if (existingReview) {
    throw new AppError('You have already submitted a review for this booking', 400);
  }

  let createdReview;
  try {
    createdReview = await Review.create({
      booking: booking._id,
      ride: booking.ride,
      passenger: passengerId,
      driver: booking.driver,
      rating: Number(rating),
      review: String(review || '').trim()
    });
  } catch (err) {
    if (err && err.code === 11000) {
      throw new AppError('You have already submitted a review for this booking', 400);
    }
    throw err;
  }

  // Recompute authoritative driver average & count
  const driverReviews = await Review.find({ driver: booking.driver }).select('rating').lean();
  const reviewCount = driverReviews.length;
  const averageRating =
    reviewCount > 0
      ? Number((driverReviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviewCount).toFixed(1))
      : null;

  await Driver.findByIdAndUpdate(booking.driver, {
    $set: {
      averageRating,
      reviewCount
    }
  });

  await Ride.updateMany({ driver: booking.driver }, { $set: { driverRating: averageRating } });

  await notificationService.createNotifications([
    {
      user: booking.driver,
      userModel: 'Driver',
      title: 'New Passenger Review',
      message: `A passenger rated your completed trip ${rating}/5 stars.`,
      type: 'review',
      relatedBooking: booking._id,
      relatedRide: booking.ride,
      link: '/driver/profile'
    }
  ]);

  await cache.delCache('active_rides_list');
  await cache.delCache(`driver_dashboard_stats:${booking.driver}`);
  await cache.delCache(`passenger_dashboard_stats:${passengerId}`);

  res.status(201).json({
    success: true,
    message: 'Driver review submitted successfully',
    review: createdReview,
    driverRating: {
      averageRating,
      reviewCount
    }
  });
};

// @desc    Get real reviews and rating summary for a driver
// @route   GET /api/reviews/driver/:id
// @access  Private
const getDriverReviews = async (req, res) => {
  const driverId = req.params.id;
  const reviews = await Review.find({ driver: driverId })
    .populate('passenger', 'fullName')
    .sort({ createdAt: -1 })
    .lean();

  const reviewCount = reviews.length;
  const averageRating =
    reviewCount > 0
      ? Number((reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviewCount).toFixed(1))
      : null;

  res.status(200).json({
    success: true,
    averageRating,
    reviewCount,
    reviews: reviews.map((r) => ({
      _id: r._id,
      booking: r.booking,
      rating: r.rating,
      review: r.review,
      passengerName: r.passenger?.fullName || 'Verified Passenger',
      createdAt: r.createdAt
    }))
  });
};

module.exports = {
  createReview,
  getDriverReviews
};
