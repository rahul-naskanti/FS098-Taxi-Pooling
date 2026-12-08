const mongoose = require('mongoose');
const Ride = require('../models/Ride');
const Booking = require('../models/Booking');
const Payment = require('../models/Payment');
const { getCache, setCache } = require('../utils/cache');
const { formatBookingRecord } = require('../services/rideService');

const REAL_SETTLED_PAYMENT_FILTER = {
  paymentStatus: 'completed',
  isSimulated: false,
  paymentMethod: { $nin: ['wallet', 'simulated_wallet'] }
};

const isRealSettledPayment = (p) =>
  p &&
  p.paymentStatus === 'completed' &&
  p.isSimulated === false &&
  p.paymentMethod !== 'wallet' &&
  p.paymentMethod !== 'simulated_wallet';

// @desc    Get passenger dashboard statistics
// @route   GET /api/dashboard/passenger
// @access  Private (Passenger only)
const getPassengerDashboardStats = async (req, res) => {
  const passengerId = req.user.id;
  const cacheKey = `passenger_dashboard_stats:${passengerId}`;

  const cached = await getCache(cacheKey);
  if (cached) {
    return res.status(200).json(cached);
  }

  const bookings = await Booking.find({ passenger: passengerId })
    .populate({
      path: 'ride',
      populate: {
        path: 'driver',
        select: 'fullName phone email vehicleName vehicleNumber isVerified verificationStatus averageRating reviewCount'
      }
    })
    .populate('driver', 'fullName phone email vehicleName vehicleNumber isVerified verificationStatus averageRating reviewCount')
    .sort({ createdAt: -1 })
    .lean();

  const nonCancelled = bookings.filter((b) => {
    const rideStatus = b.ride?.status || 'active';
    return b.bookingStatus !== 'cancelled' && rideStatus !== 'cancelled';
  });

  const activeBookingsCount = bookings.filter((b) => {
    const rideStatus = b.ride?.status || 'active';
    return b.bookingStatus === 'active' && ['active', 'in_progress'].includes(rideStatus);
  }).length;

  const moneySaved = nonCancelled.reduce((sum, b) => sum + Number(b.totalFare || 0) * 2, 0);
  const co2Reduced = Number((nonCancelled.length * 1.2).toFixed(1));

  // Real 7-day savings chart from non-cancelled bookings
  const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const weeklySavings = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateKey = d.toISOString().split('T')[0];
    const daySavings = nonCancelled
      .filter((b) => new Date(b.bookedAt || b.createdAt).toISOString().split('T')[0] === dateKey)
      .reduce((sum, b) => sum + Number(b.totalFare || 0) * 2, 0);
    weeklySavings.push({
      day: daysOfWeek[d.getDay()],
      date: dateKey,
      amount: Math.round(daySavings)
    });
  }

  const recentBookings = bookings
    .slice(0, 5)
    .map((b) => formatBookingRecord(b, { includeDriverContact: true, includePassengerContact: true }));

  const responseData = {
    success: true,
    stats: {
      totalRides: nonCancelled.length,
      moneySaved: Math.round(moneySaved),
      co2Reduced,
      activePools: activeBookingsCount
    },
    weeklySavings,
    recentBookings
  };

  await setCache(cacheKey, responseData, 300);

  res.status(200).json(responseData);
};

// @desc    Get driver dashboard statistics
// @route   GET /api/dashboard/driver
// @access  Private (Driver only)
const getDriverDashboardStats = async (req, res) => {
  const driverId = req.user.id;
  const cacheKey = `driver_dashboard_stats:${driverId}`;

  const cached = await getCache(cacheKey);
  if (cached) {
    return res.status(200).json(cached);
  }

  const rides = await Ride.find({ driver: driverId })
    .populate('passengers', 'fullName phone company')
    .sort({ createdAt: -1 })
    .lean();

  const totalRidesCreated = rides.length;
  const activePools = rides.filter((r) => ['active', 'in_progress'].includes(r.status)).length;

  // Authoritative bookings for this driver
  const driverBookings = await Booking.find({ driver: driverId })
    .populate('passenger', 'fullName phone company')
    .populate('ride', 'pickupLocation dropLocation departureDate departureTime status pricePerSeat availableSeats')
    .sort({ createdAt: -1 })
    .lean();

  const confirmedBookings = driverBookings.filter((b) => b.bookingStatus !== 'cancelled');
  const completedBookings = driverBookings.filter((b) => b.bookingStatus === 'completed' || b.ride?.status === 'completed');

  const estimatedGrossFare = confirmedBookings.reduce((sum, b) => sum + Number(b.totalFare || 0), 0);
  const completedGrossFare = completedBookings.reduce((sum, b) => sum + Number(b.totalFare || 0), 0);
  const estimatedCommission = Math.round(completedGrossFare * 0.10);
  const estimatedNetEarnings = Math.round(completedGrossFare * 0.90);

  // Settled payments exclude simulated and refunded records
  const settledPayments = await Payment.find({
    driver: driverId,
    ...REAL_SETTLED_PAYMENT_FILTER
  }).lean();

  const collectedPayment = settledPayments
    .filter(isRealSettledPayment)
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const settledCommission = settledPayments
    .filter(isRealSettledPayment)
    .reduce((sum, p) => sum + Number(p.platformCommission || 0), 0);
  const settledPayout = Math.max(0, Math.round(collectedPayment - settledCommission));

  const uniquePassengers = new Set(confirmedBookings.map((b) => String(b.passenger?._id || b.passenger)));
  const totalPassengersServed = uniquePassengers.size;

  const activeRides = rides.filter((r) => ['active', 'in_progress'].includes(r.status));

  // Authoritative passenger manifest rows for active/scheduled rides
  const manifestEntries = driverBookings
    .filter((b) => b.bookingStatus === 'active' && ['active', 'in_progress'].includes(b.ride?.status || 'active'))
    .map((b) => ({
      id: String(b._id),
      bookingId: b._id,
      bookingReference: b.bookingReference || `TP-${String(b._id).slice(-6).toUpperCase()}`,
      passengerName: b.passenger?.fullName || 'Passenger',
      passengerPhone: b.passenger?.phone || '',
      passengerCompany: b.passenger?.company || 'Not specified',
      pickup: b.pickupLocation || b.ride?.pickupLocation || '',
      dropoff: b.dropLocation || b.ride?.dropLocation || '',
      departureDate: b.departureDate || b.ride?.departureDate || '',
      departureTime: b.departureTime || b.ride?.departureTime || '',
      seatsBooked: Number(b.seatsBooked) || 1,
      totalFare: Number(b.totalFare) || 0,
      bookingStatus: b.bookingStatus,
      rideId: b.ride?._id || b.ride,
      passengerId: b.passenger?._id || b.passenger,
      bookedAt: b.bookedAt || b.createdAt
    }));

  // 7-day estimated net earnings from completed trips + settled payout
  const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const weeklyEarnings = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateKey = d.toISOString().split('T')[0];

    const dayCompletedNet = completedBookings
      .filter((b) => new Date(b.completedAt || b.updatedAt || b.createdAt).toISOString().split('T')[0] === dateKey)
      .reduce((sum, b) => sum + Number(b.totalFare || 0) * 0.90, 0);

    const daySettled = settledPayments
      .filter((p) => new Date(p.createdAt).toISOString().split('T')[0] === dateKey)
      .reduce((sum, p) => sum + (Number(p.amount || 0) - Number(p.platformCommission || 0)), 0);

    weeklyEarnings.push({
      day: daysOfWeek[d.getDay()],
      date: dateKey,
      amount: Math.round(dayCompletedNet),
      settledAmount: Math.round(daySettled)
    });
  }

  const responseData = {
    success: true,
    stats: {
      ridesGiven: totalRidesCreated,
      monthlyEarnings: estimatedNetEarnings,
      settledPayout,
      collectedPayment: Math.round(collectedPayment),
      estimatedGrossFare: Math.round(estimatedGrossFare),
      completedGrossFare: Math.round(completedGrossFare),
      estimatedCommission,
      estimatedNetEarnings,
      totalPassengers: totalPassengersServed,
      activePools
    },
    earningsSummary: {
      estimatedGrossFare: Math.round(estimatedGrossFare),
      completedGrossFare: Math.round(completedGrossFare),
      estimatedCommission,
      estimatedNetEarnings,
      collectedPayment: Math.round(collectedPayment),
      settledCommission: Math.round(settledCommission),
      settledPayout,
      hasPaymentGateway: false
    },
    activeRides,
    rideRequests: manifestEntries,
    weeklyEarnings
  };

  await setCache(cacheKey, responseData, 300);

  res.status(200).json(responseData);
};

module.exports = {
  getPassengerDashboardStats,
  getDriverDashboardStats
};
