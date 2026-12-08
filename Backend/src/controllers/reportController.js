const mongoose = require('mongoose');
const Report = require('../models/Report');
const Booking = require('../models/Booking');
const Ride = require('../models/Ride');
const notificationService = require('../services/notificationService');
const AppError = require('../utils/AppError');

const getActorId = (user) => String(user?.id || user?._id || '');

// @desc    Create an authorized problem report for a ride or booking
// @route   POST /api/reports
// @access  Private (Passenger or Driver participant)
const createReport = async (req, res) => {
  const actorId = getActorId(req.user);
  const actorRole = req.user.role;
  const { rideId, bookingId, category, description } = req.body;

  let resolvedRideId = rideId || null;
  let resolvedBookingId = bookingId || null;
  let authorized = false;

  if (bookingId) {
    const booking = await Booking.findById(bookingId).lean();
    if (!booking) {
      throw new AppError('Booking not found', 404);
    }
    const isPassenger = booking.passenger?.toString() === actorId;
    const isDriver = booking.driver?.toString() === actorId;
    if (!isPassenger && !isDriver) {
      throw new AppError('Forbidden: You are not a participant of this booking', 403);
    }
    authorized = true;
    resolvedRideId = resolvedRideId || booking.ride;
  } else if (rideId) {
    const ride = await Ride.findById(rideId).lean();
    if (!ride) {
      throw new AppError('Ride pool not found', 404);
    }
    const isDriver = ride.driver?.toString() === actorId;
    const isPassengerInArray = (ride.passengers || []).some((p) => p.toString() === actorId);
    let hasBookingOnRide = false;
    if (!isDriver && !isPassengerInArray && mongoose.connection.readyState === 1) {
      const b = await Booking.findOne({ ride: rideId, passenger: actorId }).lean();
      if (b) {
        hasBookingOnRide = true;
        resolvedBookingId = b._id;
      }
    }
    if (!isDriver && !isPassengerInArray && !hasBookingOnRide) {
      throw new AppError('Forbidden: You are not a participant of this ride pool', 403);
    }
    authorized = true;
  }

  if (!authorized) {
    throw new AppError('Forbidden: Unauthorized report request', 403);
  }

  const reporterModel = actorRole === 'driver' ? 'Driver' : 'User';
  const report = await Report.create({
    reporter: actorId,
    reporterModel,
    reporterRole: actorRole,
    ride: resolvedRideId || undefined,
    booking: resolvedBookingId || undefined,
    category,
    description,
    status: 'open',
    statusHistory: [
      {
        status: 'open',
        actorRole,
        actorName: req.user.fullName || actorRole,
        note: 'Report submitted',
        timestamp: new Date()
      }
    ]
  });

  await notificationService.createNotifications([
    {
      user: actorId,
      userModel: reporterModel,
      title: 'Support Report Submitted',
      message: 'Your problem report has been logged for review by an administrator.',
      type: 'report',
      relatedReport: report._id,
      relatedBooking: resolvedBookingId || undefined,
      relatedRide: resolvedRideId || undefined,
      link: actorRole === 'driver' ? '/driver/requests' : '/passenger/bookings'
    }
  ]);

  res.status(201).json({
    success: true,
    message: 'Problem report submitted',
    report
  });
};

// @desc    Get caller's own reports
// @route   GET /api/reports/my
// @access  Private (Passenger or Driver)
const getMyReports = async (req, res) => {
  const actorId = getActorId(req.user);
  const reports = await Report.find({ reporter: actorId })
    .populate('ride', 'pickupLocation dropLocation departureDate departureTime status')
    .populate('booking', 'bookingReference seatsBooked totalFare bookingStatus')
    .sort({ createdAt: -1 })
    .lean();

  res.status(200).json({
    success: true,
    reports
  });
};

// @desc    Get single report (strictly Reporter or Admin)
// @route   GET /api/reports/:id
// @access  Private
const getReportById = async (req, res) => {
  const actorId = getActorId(req.user);
  const report = await Report.findById(req.params.id)
    .populate('reporter', 'fullName email phone')
    .populate('ride', 'pickupLocation dropLocation departureDate departureTime status')
    .populate('booking', 'bookingReference seatsBooked totalFare bookingStatus')
    .lean();

  if (!report) {
    throw new AppError('Report not found', 404);
  }

  const reporterId = report.reporter?._id?.toString() || report.reporter?.toString();
  if (req.user.role !== 'admin' && reporterId !== actorId) {
    throw new AppError('Forbidden: You do not have permission to view this report', 403);
  }

  res.status(200).json({
    success: true,
    report
  });
};

// @desc    Admin Reports Queue
// @route   GET /api/reports/admin/queue
// @access  Private (Admin only)
const getAdminReports = async (req, res) => {
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 20;
  const skip = (page - 1) * limit;

  const query = {};
  if (req.query.status && req.query.status !== 'all') {
    query.status = req.query.status;
  }
  if (req.query.category && req.query.category !== 'all') {
    query.category = req.query.category;
  }

  const totalReports = await Report.countDocuments(query);
  const reports = await Report.find(query)
    .populate('reporter', 'fullName email phone')
    .populate('ride', 'pickupLocation dropLocation departureDate departureTime status')
    .populate('booking', 'bookingReference seatsBooked totalFare bookingStatus')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .lean();

  res.status(200).json({
    success: true,
    reports,
    page,
    totalPages: Math.max(1, Math.ceil(totalReports / limit)),
    totalReports
  });
};

// @desc    Admin updates report status, assignment, or resolution notes
// @route   PATCH /api/reports/:id/admin
// @access  Private (Admin only)
const updateAdminReport = async (req, res) => {
  const report = await Report.findById(req.params.id);
  if (!report) {
    throw new AppError('Report not found', 404);
  }

  const { status, assignedTo, resolutionNotes } = req.body;
  const adminId = getActorId(req.user);
  const adminName = req.user.fullName || 'Platform Admin';
  const prevStatus = report.status;

  if (status !== undefined) report.status = status;
  if (assignedTo !== undefined) report.assignedTo = assignedTo;
  if (resolutionNotes !== undefined) report.resolutionNotes = resolutionNotes;

  if (status === 'resolved' || status === 'dismissed') {
    report.resolvedBy = mongoose.isValidObjectId(adminId) ? adminId : null;
    report.resolvedAt = new Date();
  }

  report.statusHistory = report.statusHistory || [];
  report.statusHistory.push({
    status: report.status,
    actorRole: 'admin',
    actorName: adminName,
    note: resolutionNotes || `Updated by ${adminName}`,
    timestamp: new Date()
  });

  await report.save();

  if (status && status !== prevStatus) {
    await notificationService.createNotifications([
      {
        user: report.reporter,
        userModel: report.reporterModel,
        title: `Report Status: ${status.replace('_', ' ').toUpperCase()}`,
        message: resolutionNotes
          ? `Your support report (${report.category}) was updated to ${status}: ${resolutionNotes}`
          : `Your support report (${report.category}) status changed to ${status}.`,
        type: 'report',
        relatedReport: report._id,
        relatedBooking: report.booking,
        relatedRide: report.ride,
        link: report.reporterRole === 'driver' ? '/driver/requests' : '/passenger/bookings'
      }
    ]);
  }

  res.status(200).json({
    success: true,
    message: 'Report updated successfully',
    report
  });
};

module.exports = {
  createReport,
  getMyReports,
  getReportById,
  getAdminReports,
  updateAdminReport
};
