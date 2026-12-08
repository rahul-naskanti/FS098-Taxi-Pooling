const mongoose = require('mongoose');
const User = require('../models/User');
const Driver = require('../models/Driver');
const Ride = require('../models/Ride');
const Booking = require('../models/Booking');
const Payment = require('../models/Payment');
const { getCache, setCache, delCache } = require('../utils/cache');
const notificationService = require('../services/notificationService');
const notificationQueue = require('../queues/notificationQueue');

const REAL_SETTLED_PAYMENT_FILTER = {
  paymentStatus: 'completed',
  isSimulated: false,
  paymentMethod: { $nin: ['wallet', 'simulated_wallet'] }
};

// @desc    Get Admin Dashboard Stats
// @route   GET /api/admin/dashboard-stats
// @access  Private/Admin
const getDashboardStats = async (req, res) => {
  const cacheKey = 'admin_dashboard_stats';
  const cached = await getCache(cacheKey);
  if (cached) {
    return res.status(200).json(cached);
  }

  // Count Metrics
  const totalUsers = await User.countDocuments({ role: 'passenger' });
  const totalDrivers = await Driver.countDocuments();
  const verifiedDrivers = await Driver.countDocuments({ isVerified: true });
  const pendingVerifications = await Driver.countDocuments({ verificationStatus: 'pending' });
  
  const activeRides = await Ride.countDocuments({ status: { $in: ['active', 'in_progress'] } });
  const inProgressRides = await Ride.countDocuments({ status: 'in_progress' });
  const completedRides = await Ride.countDocuments({ status: 'completed' });
  const rejectedVerifications = await Driver.countDocuments({ verificationStatus: 'rejected' });

  // Bookings Metric
  const totalBookings = await Booking.countDocuments({ bookingStatus: { $ne: 'cancelled' } });

  // Platform Revenue Metric: settled real payments only (excludes simulated & refunded)
  const revenueResult = await Payment.aggregate([
    { $match: REAL_SETTLED_PAYMENT_FILTER },
    {
      $group: {
        _id: null,
        totalRevenue: { $sum: '$platformCommission' },
        collectedTotal: { $sum: '$amount' }
      }
    }
  ]);
  const platformRevenue = revenueResult[0] ? revenueResult[0].totalRevenue : 0;
  const collectedPayment = revenueResult[0] ? revenueResult[0].collectedTotal : 0;

  // Estimated fare across non-cancelled bookings
  const bookingEstimateAgg = await Booking.aggregate([
    { $match: { bookingStatus: { $ne: 'cancelled' } } },
    { $group: { _id: null, estimatedGross: { $sum: '$totalFare' } } }
  ]);
  const estimatedGrossFare = bookingEstimateAgg[0] ? bookingEstimateAgg[0].estimatedGross : 0;
  const estimatedCommission = Math.round(estimatedGrossFare * 0.10);

  // Weekly Revenue, Ride Growth, and Booking Trends Chart Data
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  sevenDaysAgo.setHours(0, 0, 0, 0);

  // Aggregations (real settled payments only)
  const weeklyRevenueResult = await Payment.aggregate([
    { $match: { ...REAL_SETTLED_PAYMENT_FILTER, createdAt: { $gte: sevenDaysAgo } } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        revenue: { $sum: '$platformCommission' }
      }
    }
  ]);

  const weeklyEstimatedResult = await Booking.aggregate([
    { $match: { bookingStatus: { $ne: 'cancelled' }, createdAt: { $gte: sevenDaysAgo } } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        estimatedGross: { $sum: '$totalFare' }
      }
    }
  ]);

  const weeklyRidesResult = await Ride.aggregate([
    { $match: { createdAt: { $gte: sevenDaysAgo } } },
    {
      $group: {
        _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
        count: { $sum: 1 }
      }
    }
  ]);

  const weeklyBookingsResult = await Booking.aggregate([
    { $match: { bookingStatus: { $ne: 'cancelled' }, createdAt: { $gte: sevenDaysAgo } } },
    {
      $group: {
        _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
        bookings: { $sum: 1 }
      }
    }
  ]);

  // Construct charts
  const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const weeklyRevenue = [];
  const rideGrowth = [];
  const bookingTrends = [];

  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateString = d.toISOString().split('T')[0];
    const dayName = daysOfWeek[d.getDay()];

    const revEntry = weeklyRevenueResult.find(r => r._id === dateString);
    const estEntry = weeklyEstimatedResult.find(r => r._id === dateString);
    const rideEntry = weeklyRidesResult.find(r => r._id === dateString);
    const bookingEntry = weeklyBookingsResult.find(b => b._id === dateString);

    weeklyRevenue.push({
      day: dayName,
      amount: revEntry ? Math.round(revEntry.revenue) : 0,
      estimatedCommission: estEntry ? Math.round(estEntry.estimatedGross * 0.10) : 0,
      date: dateString
    });

    rideGrowth.push({
      day: dayName,
      count: rideEntry ? rideEntry.count : 0,
      date: dateString
    });

    bookingTrends.push({
      day: dayName,
      bookings: bookingEntry ? bookingEntry.bookings : 0,
      date: dateString
    });
  }

  const responseData = {
    success: true,
    stats: {
      totalUsers,
      totalDrivers,
      verifiedDrivers,
      pendingVerifications,
      rejectedVerifications,
      activeRides,
      inProgressRides,
      completedRides,
      totalBookings,
      platformRevenue: Math.round(platformRevenue),
      collectedPayment: Math.round(collectedPayment),
      estimatedGrossFare: Math.round(estimatedGrossFare),
      estimatedCommission
    },
    charts: {
      weeklyRevenue,
      rideGrowth,
      bookingTrends
    }
  };

  await setCache(cacheKey, responseData, 300);

  res.json(responseData);
};

// @desc    Get Recent Registrants Activity Feed
// @route   GET /api/admin/recent-activity
// @access  Private/Admin
const getRecentActivity = async (req, res) => {
  const users = await User.find({ role: 'passenger' })
    .select('fullName email role createdAt isActive')
    .sort({ createdAt: -1 })
    .limit(5)
    .lean();

  const drivers = await Driver.find()
    .select('fullName email role verificationStatus createdAt isActive')
    .sort({ createdAt: -1 })
    .limit(5)
    .lean();

  const combined = [
    ...users.map(u => ({ ...u, role: 'passenger', verificationStatus: 'verified' })),
    ...drivers.map(d => ({ ...d, role: 'driver' }))
  ];

  combined.sort((a, b) => b.createdAt - a.createdAt);
  const activities = combined.slice(0, 5);

  res.json({
    success: true,
    activities
  });
};

// @desc    Get Paginated Passengers
// @route   GET /api/admin/users
// @access  Private/Admin
const getUsers = async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const skip = (page - 1) * limit;

  const search = req.query.search || '';
  const query = {
    role: 'passenger',
    $or: [
      { fullName: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } }
    ]
  };

  if (req.query.status) {
    query.isActive = req.query.status === 'active';
  }

  const totalUsers = await User.countDocuments(query);
  const users = await User.find(query)
    .select('-password')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .lean();

  // Map detail estimates only for paginated users
  const paginatedUsers = await Promise.all(users.map(async (u) => {
    const joinedRidesCount = await Booking.countDocuments({ passenger: u._id });
    const completedBookings = await Booking.find({ passenger: u._id, bookingStatus: 'completed' }).lean();
    const savingsEstimate = completedBookings.reduce((sum, b) => sum + (b.totalFare || 0), 0) * 2;

    return {
      ...u,
      bookingCount: joinedRidesCount,
      savingsEstimate
    };
  }));

  res.json({
    success: true,
    users: paginatedUsers,
    page,
    totalPages: Math.ceil(totalUsers / limit),
    totalUsers
  });
};

// @desc    Get Paginated and Sorted Drivers
// @route   GET /api/admin/drivers
// @access  Private/Admin
const getDrivers = async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const skip = (page - 1) * limit;

  const search = req.query.search || '';
  const query = {
    $or: [
      { fullName: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } }
    ]
  };

  if (req.query.verificationStatus) {
    query.verificationStatus = req.query.verificationStatus;
  }
  if (req.query.status) {
    query.isActive = req.query.status === 'active';
  }

  const totalDrivers = await Driver.countDocuments(query);

  let drivers;
  if (req.query.sortBy === 'earnings' || req.query.sortBy === 'rides') {
    const allDrivers = await Driver.find(query).select('-password').lean();
    const mapped = await Promise.all(allDrivers.map(async (d) => {
      const ridesCreated = await Ride.countDocuments({ driver: d._id });
      const activeRidesCount = await Ride.countDocuments({ driver: d._id, status: 'active' });
      
      const completedPayments = await Payment.find({ driver: d._id, ...REAL_SETTLED_PAYMENT_FILTER }).lean();
      const settledEarnings = completedPayments.reduce((sum, p) => sum + (p.amount - p.platformCommission), 0);
      const completedDriverBookings = await Booking.find({ driver: d._id, bookingStatus: 'completed' }).lean();
      const estimatedEarnings = completedDriverBookings.reduce((sum, b) => sum + Number(b.totalFare || 0) * 0.90, 0);

      const uniquePassengers = await Booking.find({ driver: d._id, bookingStatus: 'completed' }).distinct('passenger');
      const passengersServed = uniquePassengers.length;

      return {
        ...d,
        ridesCreated,
        passengersServed,
        earnings: Math.round(estimatedEarnings),
        settledEarnings: Math.round(settledEarnings),
        activeRidesCount
      };
    }));

    if (req.query.sortBy === 'earnings') {
      mapped.sort((a, b) => b.earnings - a.earnings);
    } else {
      mapped.sort((a, b) => b.ridesCreated - a.ridesCreated);
    }
    const paginatedDrivers = mapped.slice(skip, skip + limit);
    return res.json({
      success: true,
      drivers: paginatedDrivers,
      page,
      totalPages: Math.ceil(totalDrivers / limit),
      totalDrivers
    });
  } else {
    const sortObj = {};
    if (req.query.sortBy === 'verified') {
      sortObj.isVerified = -1;
    }
    sortObj.createdAt = -1;

    drivers = await Driver.find(query)
      .select('-password')
      .sort(sortObj)
      .skip(skip)
      .limit(limit)
      .lean();

    const paginatedDrivers = await Promise.all(drivers.map(async (d) => {
      const ridesCreated = await Ride.countDocuments({ driver: d._id });
      const activeRidesCount = await Ride.countDocuments({ driver: d._id, status: 'active' });
      
      const completedPayments = await Payment.find({ driver: d._id, ...REAL_SETTLED_PAYMENT_FILTER }).lean();
      const settledEarnings = completedPayments.reduce((sum, p) => sum + (p.amount - p.platformCommission), 0);
      const completedDriverBookings = await Booking.find({ driver: d._id, bookingStatus: 'completed' }).lean();
      const estimatedEarnings = completedDriverBookings.reduce((sum, b) => sum + Number(b.totalFare || 0) * 0.90, 0);

      const uniquePassengers = await Booking.find({ driver: d._id, bookingStatus: 'completed' }).distinct('passenger');
      const passengersServed = uniquePassengers.length;

      return {
        ...d,
        ridesCreated,
        passengersServed,
        earnings: Math.round(estimatedEarnings),
        settledEarnings: Math.round(settledEarnings),
        activeRidesCount
      };
    }));

    return res.json({
      success: true,
      drivers: paginatedDrivers,
      page,
      totalPages: Math.ceil(totalDrivers / limit),
      totalDrivers
    });
  }
};

// @desc    Approve or Reject Driver Verifications
// @route   PATCH /api/admin/drivers/:id/verify
// @access  Private/Admin
const updateVerificationStatus = async (req, res) => {
  const { id } = req.params;
  const { status, rejectionReason } = req.body;

  if (!['verified', 'rejected'].includes(status)) {
    res.status(400);
    throw new Error('Invalid verification status');
  }

  const user = await Driver.findById(id);
  if (!user) {
    res.status(404);
    throw new Error('Driver profile not found');
  }

  const now = new Date();
  const adminId = req.user.id && req.user.id !== 'admin-static-id' && mongoose.isValidObjectId(req.user.id)
    ? req.user.id
    : null;
  const adminName = req.user.fullName || 'Platform Admin';
  const cleanReason = status === 'rejected'
    ? String(rejectionReason || '').trim()
    : 'Documents verified by administrator';

  user.verificationStatus = status;
  user.isVerified = status === 'verified';
  user.rejectionReason = status === 'rejected' ? cleanReason : '';
  user.verifiedBy = adminId;
  user.verifiedAt = now;
  user.verificationHistory = user.verificationHistory || [];
  user.verificationHistory.push({
    status,
    reason: cleanReason,
    adminId,
    adminName,
    timestamp: now
  });
  await user.save();

  await notificationQueue.addNotificationJob('DRIVER_VERIFICATION', {
    driverId: id,
    status,
    reason: cleanReason
  });
  if (process.env.NODE_ENV !== 'test' && !notificationQueue.notificationQueue) {
    await notificationService.sendDriverVerificationStatus({
      driverId: id,
      status,
      reason: cleanReason
    });
  }

  // Cache invalidation
  await delCache('admin_dashboard_stats');
  await delCache(`driver_dashboard_stats:${id}`);

  res.json({
    success: true,
    message: `Driver status successfully updated to ${status}`,
    user
  });
};

// @desc    Toggle user active/inactive status
// @route   PATCH /api/admin/users/:id/toggle-status
// @access  Private/Admin
const toggleUserStatus = async (req, res) => {
  const { id } = req.params;
  const cleanReason = String(req.body?.reason || '').trim() || 'Account status updated by administrator';

  let user = await User.findById(id);
  if (!user) {
    user = await Driver.findById(id);
  }

  if (!user) {
    res.status(404);
    throw new Error('User or Driver not found');
  }

  const now = new Date();
  const adminId = req.user.id && req.user.id !== 'admin-static-id' && mongoose.isValidObjectId(req.user.id)
    ? req.user.id
    : null;
  const adminName = req.user.fullName || 'Platform Admin';

  user.isActive = !user.isActive;
  user.statusHistory = user.statusHistory || [];
  user.statusHistory.push({
    isActive: user.isActive,
    reason: cleanReason,
    adminId,
    adminName,
    timestamp: now
  });
  await user.save();

  // Cache invalidation
  await delCache('admin_dashboard_stats');
  await delCache(`driver_dashboard_stats:${id}`);
  await delCache(`passenger_dashboard_stats:${id}`);

  res.json({
    success: true,
    message: `User account status successfully toggled to ${user.isActive ? 'Active' : 'Inactive'}`,
    isActive: user.isActive,
    user
  });
};

// @desc    Get Platform Revenue Analytics (clearly separating estimated fare, collected payment, and settled payouts)
// @route   GET /api/admin/revenue
// @access  Private/Admin
const getRevenueAnalytics = async (req, res) => {
  // Real settled payments only (exclude simulated wallet & refunded)
  const settledPayments = await Payment.find(REAL_SETTLED_PAYMENT_FILTER)
    .populate('driver', 'fullName')
    .lean();

  const totalCollectedPayment = settledPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const totalSettledCommission = settledPayments.reduce((sum, p) => sum + Number(p.platformCommission || 0), 0);
  const totalSettledPayout = Math.max(0, totalCollectedPayment - totalSettledCommission);

  // Informational counts of excluded simulated/refunded payments
  const excludedPaymentsCount = await Payment.countDocuments({
    $or: [
      { isSimulated: true },
      { paymentMethod: { $in: ['wallet', 'simulated_wallet'] } },
      { paymentStatus: 'refunded' }
    ]
  });

  // Authoritative booking estimates (non-cancelled bookings)
  const nonCancelledBookings = await Booking.find({ bookingStatus: { $ne: 'cancelled' } })
    .populate('driver', 'fullName')
    .populate('ride', 'status pricePerSeat')
    .lean();

  const completedBookings = nonCancelledBookings.filter(
    (b) => b.bookingStatus === 'completed' || b.ride?.status === 'completed'
  );

  const estimatedGrossFare = nonCancelledBookings.reduce((sum, b) => sum + Number(b.totalFare || 0), 0);
  const completedGrossFare = completedBookings.reduce((sum, b) => sum + Number(b.totalFare || 0), 0);
  const estimatedCommission = completedGrossFare * 0.10;
  const estimatedDriverPayout = completedGrossFare * 0.90;

  const totalCompletedRides = await Ride.countDocuments({ status: 'completed' });

  const driverRevenueMap = {};
  nonCancelledBookings.forEach((b) => {
    if (!b.driver) return;
    const driverId = b.driver._id.toString();
    if (!driverRevenueMap[driverId]) {
      driverRevenueMap[driverId] = {
        driverId,
        driverName: b.driver.fullName,
        estimatedGrossFare: 0,
        completedGrossFare: 0,
        estimatedCommission: 0,
        estimatedNetEarnings: 0,
        collectedPayment: 0,
        settledCommission: 0,
        settledPayout: 0,
        grossEarnings: 0,
        platformCommission: 0,
        netEarnings: 0,
        ridesCompletedCount: 0,
        activeBookingsCount: 0
      };
    }

    const fare = Number(b.totalFare || 0);
    const isCompleted = b.bookingStatus === 'completed' || b.ride?.status === 'completed';
    driverRevenueMap[driverId].estimatedGrossFare += fare;

    if (isCompleted) {
      const estComm = fare * 0.10;
      const estNet = fare * 0.90;
      driverRevenueMap[driverId].completedGrossFare += fare;
      driverRevenueMap[driverId].estimatedCommission += estComm;
      driverRevenueMap[driverId].estimatedNetEarnings += estNet;
      driverRevenueMap[driverId].grossEarnings += fare;
      driverRevenueMap[driverId].platformCommission += estComm;
      driverRevenueMap[driverId].netEarnings += estNet;
      driverRevenueMap[driverId].ridesCompletedCount += 1;
    } else {
      driverRevenueMap[driverId].activeBookingsCount += 1;
    }
  });

  settledPayments.forEach((p) => {
    if (!p.driver) return;
    const driverId = p.driver._id.toString();
    if (!driverRevenueMap[driverId]) {
      driverRevenueMap[driverId] = {
        driverId,
        driverName: p.driver.fullName,
        estimatedGrossFare: 0,
        completedGrossFare: 0,
        estimatedCommission: 0,
        estimatedNetEarnings: 0,
        collectedPayment: 0,
        settledCommission: 0,
        settledPayout: 0,
        grossEarnings: 0,
        platformCommission: 0,
        netEarnings: 0,
        ridesCompletedCount: 0,
        activeBookingsCount: 0
      };
    }
    const amt = Number(p.amount || 0);
    const comm = Number(p.platformCommission || 0);
    driverRevenueMap[driverId].collectedPayment += amt;
    driverRevenueMap[driverId].settledCommission += comm;
    driverRevenueMap[driverId].settledPayout += Math.max(0, amt - comm);
  });

  const driverRevenues = Object.values(driverRevenueMap).map((d) => ({
    ...d,
    estimatedGrossFare: Math.round(d.estimatedGrossFare),
    completedGrossFare: Math.round(d.completedGrossFare),
    estimatedCommission: Math.round(d.estimatedCommission),
    estimatedNetEarnings: Math.round(d.estimatedNetEarnings),
    collectedPayment: Math.round(d.collectedPayment),
    settledCommission: Math.round(d.settledCommission),
    settledPayout: Math.round(d.settledPayout),
    grossEarnings: Math.round(d.grossEarnings),
    platformCommission: Math.round(d.platformCommission),
    netEarnings: Math.round(d.netEarnings)
  }));
  driverRevenues.sort((a, b) => b.estimatedGrossFare - a.estimatedGrossFare);

  const topDrivers = [...driverRevenues].slice(0, 5);

  const allCompletedRides = await Ride.find({ status: 'completed' }).lean();
  const averagePricePerSeat = allCompletedRides.length > 0
    ? allCompletedRides.reduce((sum, r) => sum + Number(r.pricePerSeat || 0), 0) / allCompletedRides.length
    : 0;

  const averagePassengersPerRide = allCompletedRides.length > 0
    ? allCompletedRides.reduce((sum, r) => sum + (r.passengers ? r.passengers.length : 0), 0) / allCompletedRides.length
    : 0;

  // Last 30 days daily breakdown (settled vs estimated)
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  thirtyDaysAgo.setHours(0, 0, 0, 0);

  const settledDailyAgg = await Payment.aggregate([
    { $match: { ...REAL_SETTLED_PAYMENT_FILTER, createdAt: { $gte: thirtyDaysAgo } } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        collected: { $sum: '$amount' },
        revenue: { $sum: '$platformCommission' }
      }
    },
    { $sort: { _id: 1 } }
  ]);

  const estimatedDailyAgg = await Booking.aggregate([
    { $match: { bookingStatus: { $ne: 'cancelled' }, createdAt: { $gte: thirtyDaysAgo } } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        estimatedFare: { $sum: '$totalFare' }
      }
    },
    { $sort: { _id: 1 } }
  ]);

  const dailyMap = {};
  estimatedDailyAgg.forEach((d) => {
    dailyMap[d._id] = {
      _id: d._id,
      estimatedFare: Math.round(d.estimatedFare),
      estimatedCommission: Math.round(d.estimatedFare * 0.10),
      collected: 0,
      revenue: 0
    };
  });
  settledDailyAgg.forEach((d) => {
    if (!dailyMap[d._id]) {
      dailyMap[d._id] = { _id: d._id, estimatedFare: 0, estimatedCommission: 0, collected: 0, revenue: 0 };
    }
    dailyMap[d._id].collected = Math.round(d.collected);
    dailyMap[d._id].revenue = Math.round(d.revenue);
  });
  const weeklyAgg = Object.values(dailyMap).sort((a, b) => a._id.localeCompare(b._id));

  res.json({
    success: true,
    totalRevenue: Math.round(totalSettledCommission),
    totalCollectedPayment: Math.round(totalCollectedPayment),
    totalSettledPayout: Math.round(totalSettledPayout),
    estimatedGrossFare: Math.round(estimatedGrossFare),
    completedGrossFare: Math.round(completedGrossFare),
    estimatedCommission: Math.round(estimatedCommission),
    estimatedDriverPayout: Math.round(estimatedDriverPayout),
    excludedSimulatedOrRefundedCount: excludedPaymentsCount,
    hasPaymentGateway: false,
    totalCompletedRides,
    driverRevenues,
    topDrivers,
    weeklyRevenueAgg: weeklyAgg,
    profitability: {
      averagePricePerSeat: Math.round(averagePricePerSeat),
      averagePassengersPerRide: parseFloat(averagePassengersPerRide.toFixed(1))
    }
  });
};

// @desc    Get Paginated Rides Ledger with linked bookings, seat counts, and status history
// @route   GET /api/admin/rides
// @access  Private/Admin
const getRides = async (req, res) => {
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 10;
  const skip = (page - 1) * limit;

  const search = req.query.search || '';
  const query = {};

  if (search) {
    query.$or = [
      { pickupLocation: { $regex: search, $options: 'i' } },
      { dropLocation: { $regex: search, $options: 'i' } }
    ];
  }

  if (req.query.status) {
    query.status = req.query.status;
  }

  if (req.query.filter === 'full') {
    query.availableSeats = 0;
  }

  // Optional booking status filter across linked Booking documents
  if (req.query.bookingStatus && ['active', 'completed', 'cancelled'].includes(req.query.bookingStatus)) {
    const matchingRideIds = await Booking.find({ bookingStatus: req.query.bookingStatus }).distinct('ride');
    query._id = { $in: matchingRideIds };
  }

  const enrichRidesWithLedger = async (rideDocs) => {
    if (!rideDocs.length) return [];
    const rideIds = rideDocs.map((r) => r._id);
    const bookings = await Booking.find({ ride: { $in: rideIds } })
      .populate('passenger', 'fullName email phone')
      .sort({ createdAt: -1 })
      .lean();

    const bookingIds = bookings.map((b) => b._id);
    const realPayments = bookingIds.length > 0
      ? await Payment.find({ booking: { $in: bookingIds }, ...REAL_SETTLED_PAYMENT_FILTER }).lean()
      : [];

    const settledByBooking = {};
    realPayments.forEach((p) => {
      settledByBooking[String(p.booking)] = (settledByBooking[String(p.booking)] || 0) + Number(p.amount || 0);
    });

    const bookingsByRide = {};
    bookings.forEach((b) => {
      const k = String(b.ride);
      if (!bookingsByRide[k]) bookingsByRide[k] = [];
      bookingsByRide[k].push({
        _id: b._id,
        bookingReference: b.bookingReference || `TP-${String(b._id).slice(-6).toUpperCase()}`,
        passengerName: b.passenger?.fullName || 'Passenger',
        passengerEmail: b.passenger?.email || '',
        seatsBooked: Number(b.seatsBooked) || 1,
        totalFare: Number(b.totalFare) || 0,
        bookingStatus: b.bookingStatus,
        paymentStatus: b.paymentStatus,
        cancellationReason: b.cancellationReason || '',
        cancelledBy: b.cancelledBy || '',
        bookedAt: b.bookedAt || b.createdAt,
        statusHistory: b.statusHistory || [],
        collectedPayment: settledByBooking[String(b._id)] || 0
      });
    });

    return rideDocs.map((r) => {
      const linkedBookings = bookingsByRide[String(r._id)] || [];
      const nonCancelled = linkedBookings.filter((b) => b.bookingStatus !== 'cancelled');
      const bookedSeats = nonCancelled.reduce((sum, b) => sum + b.seatsBooked, 0);
      const estimatedGrossFare = nonCancelled.reduce((sum, b) => sum + b.totalFare, 0);
      const collectedPayment = linkedBookings.reduce((sum, b) => sum + b.collectedPayment, 0);

      return {
        ...r,
        bookedSeats,
        totalSeats: bookedSeats + Number(r.availableSeats || 0),
        passengersCount: nonCancelled.length,
        grossRevenue: Math.round(estimatedGrossFare),
        estimatedGrossFare: Math.round(estimatedGrossFare),
        collectedPayment: Math.round(collectedPayment),
        platformCommission: Math.round(estimatedGrossFare * 0.10),
        linkedBookings
      };
    });
  };

  const totalRides = await Ride.countDocuments(query);

  if (req.query.sortBy === 'revenue' || req.query.sortBy === 'passengers') {
    const allRides = await Ride.find(query)
      .populate('driver', 'fullName vehicleName vehicleNumber')
      .sort({ createdAt: -1 })
      .lean();

    const mappedRides = await enrichRidesWithLedger(allRides);

    if (req.query.sortBy === 'revenue') {
      mappedRides.sort((a, b) => b.estimatedGrossFare - a.estimatedGrossFare);
    } else {
      mappedRides.sort((a, b) => b.bookedSeats - a.bookedSeats);
    }

    const paginatedRides = mappedRides.slice(skip, skip + limit);
    return res.json({
      success: true,
      rides: paginatedRides,
      page,
      totalPages: Math.ceil(totalRides / limit),
      totalRides
    });
  }

  const rides = await Ride.find(query)
    .populate('driver', 'fullName vehicleName vehicleNumber')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .lean();

  const paginatedRides = await enrichRidesWithLedger(rides);

  return res.json({
    success: true,
    rides: paginatedRides,
    page,
    totalPages: Math.ceil(totalRides / limit),
    totalRides
  });
};

// @desc    Get Paginated Bookings logs (New Admin Endpoint)
// @route   GET /api/admin/bookings
// @access  Private/Admin
const getBookings = async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const skip = (page - 1) * limit;

  const totalBookings = await Booking.countDocuments();
  const bookings = await Booking.find()
    .populate('passenger', 'fullName email')
    .populate('driver', 'fullName vehicleName vehicleNumber')
    .populate('ride', 'pickupLocation dropLocation departureDate departureTime')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .lean();

  res.json({
    success: true,
    bookings,
    page,
    totalPages: Math.ceil(totalBookings / limit),
    totalBookings
  });
};

module.exports = {
  getDashboardStats,
  getRecentActivity,
  getUsers,
  getDrivers,
  updateVerificationStatus,
  toggleUserStatus,
  getRevenueAnalytics,
  getRides,
  getBookings
};
