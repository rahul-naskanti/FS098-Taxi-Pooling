const mongoose = require('mongoose');
const Ride = require('../models/Ride');
const User = require('../models/User');
const Driver = require('../models/Driver');
const Booking = require('../models/Booking');
const Payment = require('../models/Payment');
const cache = require('../utils/cache');
const notificationQueue = require('../queues/notificationQueue');
const notificationService = require('./notificationService');
const AppError = require('../utils/AppError');
const { computeDepartureAt, parseOffsetMinutes } = require('../utils/dateTime');

// Helper to compute Haversine distance in kilometers
function calculateHaversineDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6378.1; // Earth radius in kilometers
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

function parseDepartureDateTime(departureDate, departureTime, rideOrOffset = null) {
  if (rideOrOffset && typeof rideOrOffset === 'object' && rideOrOffset.departureAt) {
    const explicit = new Date(rideOrOffset.departureAt);
    if (!Number.isNaN(explicit.getTime())) {
      return explicit;
    }
  }
  const tzOffset =
    rideOrOffset && typeof rideOrOffset === 'object'
      ? rideOrOffset.timezoneOffsetMinutes
      : rideOrOffset;
  return computeDepartureAt({
    departureDate,
    departureTime,
    timezoneOffsetMinutes: tzOffset
  });
}

async function runWithTransactionFallback(fn) {
  let session = null;
  if (mongoose.connection.readyState === 1 && typeof mongoose.startSession === 'function') {
    try {
      session = await mongoose.startSession();
    } catch {
      session = null;
    }
  }

  if (session) {
    try {
      await session.withTransaction(async () => {
        await fn(session);
      });
      return;
    } catch (err) {
      const msg = String(err?.message || '');
      const isNoReplSet =
        err?.code === 20 ||
        err?.codeName === 'IllegalOperation' ||
        msg.includes('Transaction numbers are only allowed on a replica set') ||
        msg.includes('replica set');
      if (!isNoReplSet) {
        throw err;
      }
    } finally {
      await session.endSession().catch(() => {});
    }
  }

  await fn(null);
}

function formatParticipantSummary(person, includeContact = false, isDriver = false) {
  if (!person || typeof person !== 'object') return {};
  const summary = {
    _id: person._id,
    id: person._id,
    fullName: person.fullName || '',
    company: person.company || '',
  };
  if (isDriver) {
    summary.vehicleName = person.vehicleName || '';
    summary.vehicleNumber = person.vehicleNumber || '';
    summary.isVerified = Boolean(person.isVerified || person.verificationStatus === 'verified');
    summary.verificationStatus = person.verificationStatus || 'pending';
    summary.averageRating = person.averageRating ?? null;
    summary.reviewCount = Number(person.reviewCount) || 0;
  }
  if (includeContact) {
    summary.phone = person.phone || '';
    summary.email = person.email || '';
  }
  return summary;
}

function formatBookingRecord(booking, { includeDriverContact = true, includePassengerContact = false } = {}) {
  const ride = (booking.ride && typeof booking.ride === 'object') ? booking.ride : {};
  const driverObj = (booking.driver && typeof booking.driver === 'object' && booking.driver.fullName)
    ? booking.driver
    : (ride.driver && typeof ride.driver === 'object' ? ride.driver : {});
  const passengerObj = (booking.passenger && typeof booking.passenger === 'object' && booking.passenger.fullName)
    ? booking.passenger
    : {};

  const effectiveStatus =
    booking.bookingStatus === 'active' && ride.status === 'cancelled'
      ? 'cancelled'
      : booking.bookingStatus === 'active' && ride.status === 'completed'
        ? 'completed'
        : booking.bookingStatus;

  const seatsBooked = Number(booking.seatsBooked) || 1;
  const farePerSeat = Number(
    booking.farePerSeat || ride.pricePerSeat || (booking.totalFare ? booking.totalFare / seatsBooked : 0)
  );
  const totalFare = Number(booking.totalFare ?? farePerSeat * seatsBooked);

  return {
    _id: booking._id,
    bookingId: booking._id,
    bookingReference: booking.bookingReference || `TP-${String(booking._id).slice(-6).toUpperCase()}`,
    rideId: ride._id || booking.ride,
    seatsBooked,
    farePerSeat,
    totalFare,
    pricePerSeat: totalFare,
    status: effectiveStatus,
    bookingStatus: effectiveStatus,
    rideStatus: ride.status || 'active',
    paymentStatus: booking.paymentStatus || 'pending',
    pickupLocation: booking.pickupLocation || ride.pickupLocation || '',
    dropLocation: booking.dropLocation || ride.dropLocation || '',
    departureDate: booking.departureDate || ride.departureDate || '',
    departureTime: booking.departureTime || ride.departureTime || '',
    departureAt: booking.departureAt || ride.departureAt || null,
    timezoneOffsetMinutes:
      booking.timezoneOffsetMinutes ?? ride.timezoneOffsetMinutes ?? null,
    meetingInstructions: booking.meetingInstructions || ride.meetingInstructions || ride.notes || '',
    vehicleType: ride.vehicleType || '',
    vehicleName: booking.vehicleName || driverObj.vehicleName || '',
    vehicleNumber: booking.vehicleNumber || ride.vehicleNumber || driverObj.vehicleNumber || '',
    driver: formatParticipantSummary(driverObj, includeDriverContact, true),
    passenger: formatParticipantSummary(passengerObj, includePassengerContact, false),
    cancellationReason: booking.cancellationReason || ride.cancellationReason || '',
    cancelledBy: booking.cancelledBy || '',
    cancelledAt: booking.cancelledAt || null,
    completedAt: booking.completedAt || ride.completedAt || null,
    statusHistory: booking.statusHistory || [],
    bookedAt: booking.bookedAt || booking.createdAt,
    createdAt: booking.createdAt
  };
}

class RideService {
  /**
   * Create a new ride pool with optional GeoJSON coordinates
   */
  async createRide(rideData, driverId, driverUser = null) {
    const {
      pickupLocation,
      dropLocation,
      departureDate,
      departureTime,
      departureAt,
      timezoneOffsetMinutes,
      availableSeats,
      pricePerSeat,
      vehicleType,
      vehicleNumber,
      notes,
      meetingInstructions,
      instantBooking,
      femaleFriendly,
      acService,
      pickupCoordinates,
      dropCoordinates
    } = rideData;

    let pickupPoint;
    if (pickupCoordinates && pickupCoordinates.latitude !== undefined && pickupCoordinates.longitude !== undefined) {
      pickupPoint = {
        type: 'Point',
        coordinates: [Number(pickupCoordinates.longitude), Number(pickupCoordinates.latitude)]
      };
    }

    let dropPoint;
    if (dropCoordinates && dropCoordinates.latitude !== undefined && dropCoordinates.longitude !== undefined) {
      dropPoint = {
        type: 'Point',
        coordinates: [Number(dropCoordinates.longitude), Number(dropCoordinates.latitude)]
      };
    }

    const seatsNum = Number(availableSeats);
    const priceNum = Number(pricePerSeat);
    const tzOffset =
      timezoneOffsetMinutes !== undefined && timezoneOffsetMinutes !== null
        ? parseOffsetMinutes(timezoneOffsetMinutes)
        : null;
    const computedDepartureAt = computeDepartureAt({
      departureAt,
      departureDate,
      departureTime,
      timezoneOffsetMinutes: tzOffset
    });

    const ride = await Ride.create({
      driver: driverId,
      pickupLocation,
      dropLocation,
      ...(pickupPoint && { pickupPoint }),
      ...(dropPoint && { dropPoint }),
      departureDate,
      departureTime,
      ...(computedDepartureAt && { departureAt: computedDepartureAt }),
      ...(tzOffset !== null && { timezoneOffsetMinutes: tzOffset }),
      availableSeats: seatsNum,
      remainingSeats: seatsNum,
      pricePerSeat: priceNum,
      farePerSeat: priceNum,
      vehicleType,
      vehicleNumber: vehicleNumber || driverUser?.vehicleNumber || '',
      isVerifiedDriver: Boolean(driverUser?.isVerified || driverUser?.verificationStatus === 'verified'),
      driverRating: driverUser?.averageRating ?? null,
      notes: notes || '',
      meetingInstructions: meetingInstructions || notes || '',
      instantBooking: instantBooking !== undefined ? Boolean(instantBooking) : true,
      femaleFriendly: Boolean(femaleFriendly),
      acService: acService !== undefined ? Boolean(acService) : true,
      passengers: [],
      statusHistory: [
        {
          status: 'active',
          actorRole: 'driver',
          actorId: driverId,
          reason: 'Ride pool published',
          timestamp: new Date()
        }
      ]
    });

    await cache.delCache('active_rides_list');
    await cache.delCache('admin_dashboard_stats');
    await cache.delCache(`driver_dashboard_stats:${driverId}`);

    return ride;
  }

  /**
   * Fetch all active rides (Cache-Aside pattern) without exposing driver private contact info
   */
  async getAllActiveRides() {
    const cacheKey = 'active_rides_list';
    const cached = await cache.getCache(cacheKey);
    if (cached) {
      return { rides: cached.rides, _fromCache: true };
    }

    const rides = await Ride.find({ status: 'active' })
      .populate('driver', 'fullName vehicleName vehicleNumber isVerified verificationStatus averageRating reviewCount')
      .sort({ createdAt: -1 })
      .lean();

    await cache.setCache(cacheKey, { success: true, rides }, 300);
    return { rides, _fromCache: false };
  }

  /**
   * Fetch single ride by ID (Cache-Aside pattern) without exposing driver private contact info
   */
  async getRideById(rideId) {
    const cacheKey = `ride:${rideId}`;
    const cached = await cache.getCache(cacheKey);
    if (cached) {
      return { ride: cached.ride, _fromCache: true };
    }

    const ride = await Ride.findById(rideId)
      .populate('driver', 'fullName vehicleName vehicleNumber isVerified verificationStatus averageRating reviewCount')
      .lean();

    if (!ride) {
      throw new AppError('Ride pool not found', 404);
    }

    await cache.setCache(cacheKey, { success: true, ride }, 300);
    return { ride, _fromCache: false };
  }

  /**
   * Geospatial $near query finding nearby active rides
   */
  async getNearbyRides({ latitude, longitude, radiusKm = 5, limit = 10 }) {
    const maxDistanceMeters = radiusKm * 1000;

    const rides = await Ride.find({
      status: 'active',
      pickupPoint: {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [longitude, latitude]
          },
          $maxDistance: maxDistanceMeters
        }
      }
    })
      .populate('driver', 'fullName vehicleName vehicleNumber isVerified verificationStatus averageRating reviewCount')
      .limit(limit)
      .lean();

    return rides.map((ride) => {
      const coords = ride.pickupPoint?.coordinates || [0, 0];
      const distanceKm = calculateHaversineDistanceKm(latitude, longitude, coords[1], coords[0]);
      return {
        ...ride,
        distanceKm
      };
    });
  }

  /**
   * Geospatial $geoWithin query finding rides inside a geographical circle
   */
  async getRidesWithinArea({ latitude, longitude, radiusKm = 5, limit = 10 }) {
    const radiusRadians = radiusKm / 6378.1;

    const rides = await Ride.find({
      status: 'active',
      pickupPoint: {
        $geoWithin: {
          $centerSphere: [[longitude, latitude], radiusRadians]
        }
      }
    })
      .populate('driver', 'fullName vehicleName vehicleNumber isVerified verificationStatus averageRating reviewCount')
      .limit(limit)
      .lean();

    return rides.map((ride) => {
      const coords = ride.pickupPoint?.coordinates || [0, 0];
      const distanceKm = calculateHaversineDistanceKm(latitude, longitude, coords[1], coords[0]);
      return {
        ...ride,
        distanceKm
      };
    });
  }

  /**
   * Authoritative, transactional instant booking logic shared across /rides/:id/join and /bookings
   */
  async bookSeats(rideId, passengerId, seatsRequested = 1, customInstructions = '') {
    const seats = Number(seatsRequested);
    if (!Number.isInteger(seats) || seats < 1 || seats > 8) {
      throw new AppError('Requested seat count must be a whole number between 1 and 8', 400);
    }

    const existingRide = await Ride.findById(rideId).lean();
    if (!existingRide) {
      throw new AppError('Ride pool not found', 404);
    }

    const rideDriverId = existingRide.driver?._id
      ? existingRide.driver._id.toString()
      : existingRide.driver.toString();

    if (rideDriverId === passengerId.toString()) {
      throw new AppError('Drivers cannot join their own ride pools', 400);
    }

    if (existingRide.status && existingRide.status !== 'active') {
      throw new AppError(`Cannot book a ride that is ${existingRide.status}`, 400);
    }

    const departureDt = parseDepartureDateTime(
      existingRide.departureDate,
      existingRide.departureTime,
      existingRide
    );
    if (departureDt && departureDt.getTime() < Date.now() - 5 * 60 * 1000) {
      throw new AppError('Cannot book a ride whose departure time has already passed', 400);
    }

    const passengersStringList = (existingRide.passengers || []).map((p) => p.toString());
    if (passengersStringList.includes(passengerId.toString())) {
      throw new AppError('You have already joined this ride pool', 400);
    }

    if (mongoose.connection.readyState === 1 || Booking.findOne?._isMockFunction) {
      const existingActiveBooking = await Booking.findOne({
        ride: rideId,
        passenger: passengerId,
        bookingStatus: 'active'
      }).lean();

      if (existingActiveBooking) {
        throw new AppError('You already have an active booking for this ride pool', 400);
      }
    }

    const currentAvailableSeats = Number(existingRide.availableSeats ?? 0);
    if (currentAvailableSeats <= 0) {
      throw new AppError('This ride pool has no available seats remaining', 400);
    }
    if (currentAvailableSeats < seats) {
      throw new AppError(`Only ${currentAvailableSeats} seat(s) remaining on this ride`, 400);
    }

    const farePerSeat = Number(existingRide.pricePerSeat ?? existingRide.farePerSeat ?? 0);
    const serverTotalFare = Number((farePerSeat * seats).toFixed(2));
    const serverCommission = Number((serverTotalFare * 0.10).toFixed(2));

    let driverSnapshot = null;
    if (mongoose.connection.readyState === 1) {
      driverSnapshot = await Driver.findById(rideDriverId)
        .select('vehicleName vehicleNumber')
        .lean();
    }

    let updatedRide;
    let booking;
    let payment;

    const executeBookingSteps = async (sess) => {
      const options = sess ? { session: sess, new: true } : { new: true };
      const incFields = { availableSeats: -seats };
      if (typeof existingRide.remainingSeats === 'number') {
        incFields.remainingSeats = -seats;
      }

      // Step 1: Atomic seat reservation check-and-decrement
      updatedRide = await Ride.findOneAndUpdate(
        {
          _id: rideId,
          availableSeats: { $gte: seats },
          passengers: { $ne: passengerId },
          status: 'active'
        },
        {
          $inc: incFields,
          $addToSet: { passengers: passengerId }
        },
        options
      );

      if (!updatedRide) {
        throw new AppError('Could not join ride pool. It might have filled up or changed status.', 400);
      }

      // Step 2: Create authoritative Booking record with server-calculated total
      const bookingRef = `TP-${new mongoose.Types.ObjectId().toString().slice(-6).toUpperCase()}`;
      const bookingData = {
        ride: rideId,
        passenger: passengerId,
        driver: rideDriverId,
        seatsBooked: seats,
        farePerSeat,
        totalFare: serverTotalFare,
        bookingStatus: 'active',
        paymentStatus: 'pending',
        bookingReference: bookingRef,
        pickupLocation: existingRide.pickupLocation || '',
        dropLocation: existingRide.dropLocation || '',
        departureDate: existingRide.departureDate || '',
        departureTime: existingRide.departureTime || '',
        ...(departureDt && { departureAt: departureDt }),
        ...(existingRide.timezoneOffsetMinutes !== undefined &&
          existingRide.timezoneOffsetMinutes !== null && {
            timezoneOffsetMinutes: existingRide.timezoneOffsetMinutes
          }),
        meetingInstructions: customInstructions || existingRide.meetingInstructions || existingRide.notes || '',
        vehicleName: driverSnapshot?.vehicleName || existingRide.vehicleType || '',
        vehicleNumber: existingRide.vehicleNumber || driverSnapshot?.vehicleNumber || '',
        statusHistory: [
          {
            status: 'active',
            actorRole: 'passenger',
            actorId: passengerId,
            reason: `Instant confirmation (${seats} seat${seats > 1 ? 's' : ''})`,
            timestamp: new Date()
          }
        ]
      };

      const bookingOptions = sess ? { session: sess } : {};
      try {
        const createdBookingResult = await Booking.create([bookingData], bookingOptions);
        booking = Array.isArray(createdBookingResult) ? createdBookingResult[0] : createdBookingResult;

        // Step 3: Create non-settled payment intent placeholder (simulated until gateway added)
        const transactionId = `SIM-${new mongoose.Types.ObjectId().toString().toUpperCase()}`;
        const paymentData = {
          booking: booking ? booking._id : new mongoose.Types.ObjectId(),
          passenger: passengerId,
          driver: rideDriverId,
          amount: serverTotalFare,
          platformCommission: serverCommission,
          paymentMethod: 'simulated_wallet',
          isSimulated: true,
          paymentStatus: 'pending',
          transactionId
        };

        const paymentOptions = sess ? { session: sess } : {};
        const createdPaymentResult = await Payment.create([paymentData], paymentOptions);
        payment = Array.isArray(createdPaymentResult) ? createdPaymentResult[0] : createdPaymentResult;
      } catch (writeErr) {
        // Compensating rollback when running without an active DB transaction
        if (!sess && mongoose.connection.readyState === 1) {
          const rollbackInc = { availableSeats: seats };
          if (typeof existingRide.remainingSeats === 'number') {
            rollbackInc.remainingSeats = seats;
          }
          await Ride.findByIdAndUpdate(rideId, {
            $inc: rollbackInc,
            $pull: { passengers: passengerId }
          }).catch(() => {});
          if (booking && booking._id) {
            await Booking.deleteOne({ _id: booking._id }).catch(() => {});
          }
        }
        if (writeErr && writeErr.code === 11000) {
          throw new AppError('You already have an active booking for this ride pool', 400);
        }
        throw writeErr;
      }
    };

    await runWithTransactionFallback(executeBookingSteps);

    // POST-COMMIT ASYNCHRONOUS SIDE EFFECTS
    await notificationQueue.addNotificationJob('BOOKING_CONFIRMATION', {
      bookingId: booking ? booking._id : null,
      rideId,
      passengerId,
      driverId: rideDriverId,
      seatsBooked: seats,
      pickupLocation: existingRide.pickupLocation,
      dropLocation: existingRide.dropLocation
    });

    // Ensure Notification documents are persisted even if no Redis/BullMQ worker is running locally
    if (process.env.NODE_ENV !== 'test' && !notificationQueue.notificationQueue) {
      await notificationService.sendBookingConfirmation({
        bookingId: booking ? booking._id : null,
        rideId,
        passengerId,
        driverId: rideDriverId,
        seatsBooked: seats,
        pickupLocation: existingRide.pickupLocation,
        dropLocation: existingRide.dropLocation
      });
    }

    // POST-COMMIT CACHE INVALIDATION
    await cache.delCache(`ride:${rideId}`);
    await cache.delCache('active_rides_list');
    await cache.delCache('admin_dashboard_stats');
    await cache.delCache(`passenger_dashboard_stats:${passengerId}`);
    await cache.delCache(`driver_dashboard_stats:${rideDriverId}`);

    return { ride: updatedRide, booking, payment };
  }

  /**
   * Backward-compatible alias for single-seat / multi-seat ride join
   */
  async joinRide(rideId, passengerId, seatsBooked = 1) {
    return await this.bookSeats(rideId, passengerId, seatsBooked);
  }

  /**
   * Cancel a booking by booking ID or legacy ride ID, restoring seats once and notifying the driver
   */
  async cancelBooking(identifier, passengerId, reason = 'Cancelled by passenger') {
    const cleanReason = (reason && String(reason).trim()) || 'Cancelled by passenger';
    const isValidObjId = mongoose.isValidObjectId(identifier);

    let booking = null;
    if (isValidObjId) {
      booking = await Booking.findById(identifier);
      if (booking && booking.passenger.toString() !== passengerId.toString()) {
        throw new AppError('Forbidden: You can only cancel your own bookings', 403);
      }
    }

    if (!booking && isValidObjId) {
      booking = await Booking.findOne({
        ride: identifier,
        passenger: passengerId,
        bookingStatus: 'active'
      });
    }

    if (!booking) {
      throw new AppError('Booking not found', 404);
    }

    if (booking.bookingStatus !== 'active') {
      throw new AppError(`Booking is already ${booking.bookingStatus}`, 400);
    }

    const ride = await Ride.findById(booking.ride);
    if (!ride) {
      throw new AppError('Associated ride pool not found', 404);
    }

    if (ride.status === 'completed' || ride.status === 'in_progress') {
      throw new AppError(`Cannot cancel a booking for a ride that is ${ride.status}`, 400);
    }

    const seatsToRestore = Number(booking.seatsBooked) || 1;
    const prevPaymentStatus = booking.paymentStatus || 'pending';
    const prevRideRemainingDefined = typeof ride.remainingSeats === 'number';
    const now = new Date();

    let updatedBooking = null;
    let updatedRide = null;

    const executeCancelSteps = async (sess) => {
      const opts = sess ? { session: sess, new: true } : { new: true };
      let bookingCancelled = false;
      let rideSeatsRestored = false;

      try {
        // Step 1: Atomically lock booking transition active -> cancelled
        updatedBooking = await Booking.findOneAndUpdate(
          { _id: booking._id, passenger: passengerId, bookingStatus: 'active' },
          {
            $set: {
              bookingStatus: 'cancelled',
              paymentStatus: 'refunded',
              cancellationReason: cleanReason,
              cancelledBy: 'passenger',
              cancelledAt: now
            },
            $push: {
              statusHistory: {
                status: 'cancelled',
                actorRole: 'passenger',
                actorId: passengerId,
                reason: cleanReason,
                timestamp: now
              }
            }
          },
          opts
        );

        if (!updatedBooking) {
          throw new AppError('Booking was already cancelled or modified', 400);
        }
        bookingCancelled = true;

        // Step 2: Atomically restore seats & pull passenger while ride is active
        const incFields = { availableSeats: seatsToRestore };
        if (prevRideRemainingDefined) {
          incFields.remainingSeats = seatsToRestore;
        }

        updatedRide = await Ride.findOneAndUpdate(
          { _id: ride._id, status: 'active' },
          {
            $inc: incFields,
            $pull: { passengers: passengerId }
          },
          opts
        );

        if (!updatedRide) {
          throw new AppError(
            'Ride is no longer active; cannot complete booking cancellation',
            400
          );
        }
        rideSeatsRestored = true;

        // Step 3: Mark linked payment records refunded
        const paymentOpts = sess ? { session: sess } : {};
        await Payment.updateMany(
          { booking: booking._id, paymentStatus: { $ne: 'refunded' } },
          { $set: { paymentStatus: 'refunded' } },
          paymentOpts
        );
      } catch (err) {
        // Compensating rollback when running without a DB transaction session
        if (!sess) {
          if (rideSeatsRestored) {
            const revertInc = { availableSeats: -seatsToRestore };
            if (prevRideRemainingDefined) {
              revertInc.remainingSeats = -seatsToRestore;
            }
            await Ride.findByIdAndUpdate(ride._id, {
              $inc: revertInc,
              $addToSet: { passengers: passengerId }
            }).catch(() => {});
          }
          if (bookingCancelled) {
            await Booking.findOneAndUpdate(
              { _id: booking._id, bookingStatus: 'cancelled' },
              {
                $set: {
                  bookingStatus: 'active',
                  paymentStatus: prevPaymentStatus,
                  cancellationReason: '',
                  cancelledBy: '',
                  cancelledAt: null
                },
                $push: {
                  statusHistory: {
                    status: 'active',
                    actorRole: 'system',
                    reason: 'Compensating rollback after cancellation failure',
                    timestamp: new Date()
                  }
                }
              }
            ).catch(() => {});
          }
        }
        throw err;
      }
    };

    await runWithTransactionFallback(executeCancelSteps);

    await notificationService.createNotifications([
      {
        user: passengerId,
        userModel: 'User',
        title: 'Booking Cancelled',
        message: `Cancelled ${seatsToRestore} seat(s) from ${ride.pickupLocation} to ${ride.dropLocation}. Reason: ${cleanReason}`,
        type: 'cancel',
        relatedBooking: booking._id,
        relatedRide: ride._id,
        link: `/passenger/bookings?bookingId=${booking._id}`
      },
      {
        user: ride.driver,
        userModel: 'Driver',
        title: 'Passenger Cancelled Booking',
        message: `A passenger cancelled ${seatsToRestore} seat(s) on ${ride.pickupLocation} → ${ride.dropLocation}. Reason: ${cleanReason}`,
        type: 'cancel',
        relatedBooking: booking._id,
        relatedRide: ride._id,
        link: '/driver/requests'
      }
    ]);

    await cache.delCache(`ride:${ride._id}`);
    await cache.delCache('active_rides_list');
    await cache.delCache('admin_dashboard_stats');
    await cache.delCache(`passenger_dashboard_stats:${passengerId}`);
    await cache.delCache(`driver_dashboard_stats:${ride.driver}`);

    return { booking: updatedBooking, ride: updatedRide };
  }

  /**
   * Get single authoritative booking detail with strict owner/driver/admin authorization
   */
  async getBookingById(bookingId, requester) {
    const booking = await Booking.findById(bookingId)
      .populate({
        path: 'ride',
        populate: {
          path: 'driver',
          select: 'fullName phone email vehicleName vehicleNumber isVerified verificationStatus averageRating reviewCount'
        }
      })
      .populate('driver', 'fullName phone email vehicleName vehicleNumber isVerified verificationStatus averageRating reviewCount')
      .populate('passenger', 'fullName phone email company')
      .lean();

    if (!booking) {
      throw new AppError('Booking not found', 404);
    }

    const passengerId = booking.passenger?._id?.toString() || booking.passenger?.toString();
    const driverId = booking.driver?._id?.toString() || booking.driver?.toString();
    const requesterId = requester.id?.toString() || requester._id?.toString();

    const isAdmin = requester.role === 'admin';
    const isPassengerOwner = requesterId === passengerId;
    const isRideDriver = requesterId === driverId;

    if (!isAdmin && !isPassengerOwner && !isRideDriver) {
      throw new AppError('Forbidden: You do not have permission to access this booking', 403);
    }

    return formatBookingRecord(booking, {
      includeDriverContact: isPassengerOwner || isRideDriver || isAdmin,
      includePassengerContact: isRideDriver || isAdmin || isPassengerOwner
    });
  }

  /**
   * Driver trip start transition: active -> in_progress
   */
  async startRide(rideId, driverId) {
    const ride = await Ride.findById(rideId);
    if (!ride) {
      throw new AppError('Ride pool not found', 404);
    }
    if (ride.driver.toString() !== driverId.toString()) {
      throw new AppError('Not authorized to start this ride pool', 403);
    }
    if (ride.status !== 'active') {
      throw new AppError(`Cannot start a ride that is already ${ride.status}`, 400);
    }

    const now = new Date();
    ride.status = 'in_progress';
    ride.startedAt = now;
    ride.statusHistory = ride.statusHistory || [];
    ride.statusHistory.push({
      status: 'in_progress',
      actorRole: 'driver',
      actorId: driverId,
      reason: 'Driver started trip',
      timestamp: now
    });
    await ride.save();

    const activeBookings = await Booking.find({ ride: ride._id, bookingStatus: 'active' });
    const notifications = [];
    for (const b of activeBookings) {
      b.statusHistory = b.statusHistory || [];
      b.statusHistory.push({
        status: 'in_progress',
        actorRole: 'driver',
        actorId: driverId,
        reason: 'Trip started',
        timestamp: now
      });
      await b.save();
      notifications.push({
        user: b.passenger,
        userModel: 'User',
        title: 'Trip Started',
        message: `Your driver has started the trip from ${ride.pickupLocation} to ${ride.dropLocation}.`,
        type: 'trip',
        relatedBooking: b._id,
        relatedRide: ride._id,
        link: `/passenger/bookings?bookingId=${b._id}`
      });
      await cache.delCache(`passenger_dashboard_stats:${b.passenger}`);
    }

    await notificationService.createNotifications(notifications);
    await cache.delCache(`ride:${rideId}`);
    await cache.delCache('active_rides_list');
    await cache.delCache('admin_dashboard_stats');
    await cache.delCache(`driver_dashboard_stats:${driverId}`);

    return ride;
  }

  /**
   * Driver trip completion transition: active|in_progress -> completed
   */
  async completeRide(rideId, driverId) {
    const ride = await Ride.findById(rideId);
    if (!ride) {
      throw new AppError('Ride pool not found', 404);
    }
    if (ride.driver.toString() !== driverId.toString()) {
      throw new AppError('Not authorized to complete this ride pool', 403);
    }
    if (!['active', 'in_progress'].includes(ride.status)) {
      throw new AppError(`Cannot complete a ride that is already ${ride.status}`, 400);
    }

    const now = new Date();
    ride.status = 'completed';
    ride.completedAt = now;
    ride.statusHistory = ride.statusHistory || [];
    ride.statusHistory.push({
      status: 'completed',
      actorRole: 'driver',
      actorId: driverId,
      reason: 'Driver completed trip',
      timestamp: now
    });
    await ride.save();

    const activeBookings = await Booking.find({ ride: ride._id, bookingStatus: 'active' });
    const notifications = [];
    for (const b of activeBookings) {
      b.bookingStatus = 'completed';
      b.completedAt = now;
      b.statusHistory = b.statusHistory || [];
      b.statusHistory.push({
        status: 'completed',
        actorRole: 'driver',
        actorId: driverId,
        reason: 'Trip completed',
        timestamp: now
      });
      await b.save();

      notifications.push({
        user: b.passenger,
        userModel: 'User',
        title: 'Trip Completed',
        message: `Your trip from ${ride.pickupLocation} to ${ride.dropLocation} is complete. You can leave a driver review in Ride History.`,
        type: 'trip',
        relatedBooking: b._id,
        relatedRide: ride._id,
        link: '/passenger/history'
      });
      await cache.delCache(`passenger_dashboard_stats:${b.passenger}`);
    }

    await notificationService.createNotifications(notifications);
    await cache.delCache(`ride:${rideId}`);
    await cache.delCache('active_rides_list');
    await cache.delCache('admin_dashboard_stats');
    await cache.delCache(`driver_dashboard_stats:${driverId}`);

    return ride;
  }

  /**
   * Driver trip cancellation transition: active|in_progress -> cancelled (with required reason)
   */
  async cancelRideByDriver(rideId, driverId, reason) {
    const cleanReason = String(reason || '').trim();
    if (cleanReason.length < 3) {
      throw new AppError('Cancellation reason is required (at least 3 characters)', 400);
    }

    const ride = await Ride.findById(rideId);
    if (!ride) {
      throw new AppError('Ride pool not found', 404);
    }
    if (ride.driver.toString() !== driverId.toString()) {
      throw new AppError('Not authorized to cancel this ride pool', 403);
    }
    if (ride.status === 'completed' || ride.status === 'cancelled') {
      throw new AppError(`Cannot cancel a ride that is already ${ride.status}`, 400);
    }

    const now = new Date();
    const notifications = [];
    let cancelledRide = ride;

    await runWithTransactionFallback(async (sess) => {
      const opts = sess ? { session: sess, new: true } : { new: true };
      const multiOpts = sess ? { session: sess } : {};

      cancelledRide = await Ride.findOneAndUpdate(
        { _id: ride._id, driver: driverId, status: { $in: ['active', 'in_progress'] } },
        {
          $set: {
            status: 'cancelled',
            cancelledAt: now,
            cancellationReason: cleanReason
          },
          $push: {
            statusHistory: {
              status: 'cancelled',
              actorRole: 'driver',
              actorId: driverId,
              reason: cleanReason,
              timestamp: now
            }
          }
        },
        opts
      );

      if (!cancelledRide) {
        throw new AppError('Ride could not be cancelled (already completed or cancelled)', 400);
      }

      const activeBookings = await Booking.find({ ride: ride._id, bookingStatus: 'active' });
      const activeIds = activeBookings.map((b) => b._id);

      if (activeIds.length > 0) {
        await Booking.updateMany(
          { _id: { $in: activeIds }, bookingStatus: 'active' },
          {
            $set: {
              bookingStatus: 'cancelled',
              paymentStatus: 'refunded',
              cancellationReason: cleanReason,
              cancelledBy: 'driver',
              cancelledAt: now
            },
            $push: {
              statusHistory: {
                status: 'cancelled',
                actorRole: 'driver',
                actorId: driverId,
                reason: cleanReason,
                timestamp: now
              }
            }
          },
          multiOpts
        );

        await Payment.updateMany(
          { booking: { $in: activeIds }, paymentStatus: { $ne: 'refunded' } },
          { $set: { paymentStatus: 'refunded' } },
          multiOpts
        );
      }

      for (const booking of activeBookings) {
        notifications.push({
          user: booking.passenger,
          userModel: 'User',
          title: 'Ride Cancelled by Driver',
          message: `Your ride from ${ride.pickupLocation} to ${ride.dropLocation} was cancelled by the driver. Reason: ${cleanReason}`,
          type: 'cancel',
          relatedBooking: booking._id,
          relatedRide: ride._id,
          link: `/passenger/bookings?bookingId=${booking._id}`
        });
        await cache.delCache(`passenger_dashboard_stats:${booking.passenger}`);
      }
    });

    notifications.push({
      user: ride.driver,
      userModel: 'Driver',
      title: 'Ride Cancelled',
      message: `Cancelled ride ${ride.pickupLocation} → ${ride.dropLocation}. Reason: ${cleanReason}`,
      type: 'cancel',
      relatedRide: ride._id,
      link: '/driver/history'
    });

    await notificationService.createNotifications(notifications);
    await cache.delCache(`ride:${rideId}`);
    await cache.delCache('active_rides_list');
    await cache.delCache('admin_dashboard_stats');
    await cache.delCache(`driver_dashboard_stats:${driverId}`);

    return cancelledRide;
  }

  /**
   * Driver removes a passenger's booking cleanly and restores booked seats
   */
  async removePassenger(rideId, driverId, passengerId, reason = 'Removed by driver') {
    const ride = await Ride.findById(rideId);
    if (!ride) {
      throw new AppError('Ride pool not found', 404);
    }
    if (ride.driver.toString() !== driverId.toString()) {
      throw new AppError('Not authorized to manage passengers for this ride pool', 403);
    }
    if (ride.status === 'completed' || ride.status === 'cancelled') {
      throw new AppError(`Cannot remove passengers from a ${ride.status} ride`, 400);
    }

    const booking = await Booking.findOne({
      ride: rideId,
      passenger: passengerId,
      bookingStatus: 'active'
    });

    if (!booking && !(ride.passengers || []).some((p) => p.toString() === passengerId.toString())) {
      throw new AppError('Passenger does not have an active booking on this ride', 400);
    }

    const seatsToRestore = Number(booking?.seatsBooked) || 1;
    const prevBookingPaymentStatus = booking?.paymentStatus || 'pending';
    const prevRideRemainingDefined = typeof ride.remainingSeats === 'number';
    const now = new Date();
    const cleanReason = String(reason || 'Removed by driver').trim();
    let updatedRide = null;

    await runWithTransactionFallback(async (sess) => {
      const opts = sess ? { session: sess, new: true } : { new: true };
      const paymentOpts = sess ? { session: sess } : {};
      let bookingCancelled = false;
      let rideSeatsRestored = false;

      try {
        if (booking) {
          const updatedBooking = await Booking.findOneAndUpdate(
            { _id: booking._id, bookingStatus: 'active' },
            {
              $set: {
                bookingStatus: 'cancelled',
                paymentStatus: 'refunded',
                cancellationReason: cleanReason,
                cancelledBy: 'driver',
                cancelledAt: now
              },
              $push: {
                statusHistory: {
                  status: 'cancelled',
                  actorRole: 'driver',
                  actorId: driverId,
                  reason: cleanReason,
                  timestamp: now
                }
              }
            },
            opts
          );
          if (!updatedBooking) {
            throw new AppError('Booking was already cancelled', 400);
          }
          bookingCancelled = true;
        }

        const incFields = { availableSeats: seatsToRestore };
        if (prevRideRemainingDefined) {
          incFields.remainingSeats = seatsToRestore;
        }

        updatedRide = await Ride.findOneAndUpdate(
          { _id: rideId, status: { $in: ['active', 'in_progress'] } },
          {
            $inc: incFields,
            $pull: { passengers: passengerId }
          },
          opts
        );
        if (!updatedRide) {
          throw new AppError('Ride could not be updated while removing passenger', 400);
        }
        rideSeatsRestored = true;

        if (booking) {
          await Payment.updateMany(
            { booking: booking._id, paymentStatus: { $ne: 'refunded' } },
            { $set: { paymentStatus: 'refunded' } },
            paymentOpts
          );
        }
      } catch (err) {
        if (!sess) {
          if (rideSeatsRestored) {
            const revertInc = { availableSeats: -seatsToRestore };
            if (prevRideRemainingDefined) revertInc.remainingSeats = -seatsToRestore;
            await Ride.findByIdAndUpdate(rideId, {
              $inc: revertInc,
              $addToSet: { passengers: passengerId }
            }).catch(() => {});
          }
          if (bookingCancelled && booking) {
            await Booking.findOneAndUpdate(
              { _id: booking._id, bookingStatus: 'cancelled' },
              {
                $set: {
                  bookingStatus: 'active',
                  paymentStatus: prevBookingPaymentStatus,
                  cancellationReason: '',
                  cancelledBy: '',
                  cancelledAt: null
                }
              }
            ).catch(() => {});
          }
        }
        throw err;
      }
    });

    await notificationService.createNotifications([
      {
        user: passengerId,
        userModel: 'User',
        title: 'Booking Cancelled by Driver',
        message: `The driver cancelled your reservation on ${ride.pickupLocation} → ${ride.dropLocation}. Reason: ${cleanReason}`,
        type: 'cancel',
        relatedBooking: booking?._id,
        relatedRide: ride._id,
        link: '/passenger/bookings'
      },
      {
        user: ride.driver,
        userModel: 'Driver',
        title: 'Passenger Removed from Manifest',
        message: `Removed passenger booking (${seatsToRestore} seat(s)) from ${ride.pickupLocation} → ${ride.dropLocation}.`,
        type: 'cancel',
        relatedRide: ride._id,
        link: '/driver/requests'
      }
    ]);

    await cache.delCache(`ride:${rideId}`);
    await cache.delCache('active_rides_list');
    await cache.delCache('admin_dashboard_stats');
    await cache.delCache(`passenger_dashboard_stats:${passengerId}`);
    await cache.delCache(`driver_dashboard_stats:${driverId}`);

    return updatedRide;
  }

  /**
   * Get rides created by driver enriched with authoritative booking manifest data
   */
  async getDriverRides(driverId) {
    const rides = await Ride.find({ driver: driverId })
      .populate('passengers', 'fullName phone company')
      .sort({ createdAt: -1 })
      .lean();

    if (rides.length === 0) return [];

    const rideIds = rides.map((r) => r._id);
    const bookings = await Booking.find({ ride: { $in: rideIds } })
      .populate('passenger', 'fullName phone company')
      .sort({ createdAt: -1 })
      .lean();

    const bookingsByRide = {};
    bookings.forEach((b) => {
      const key = String(b.ride);
      if (!bookingsByRide[key]) bookingsByRide[key] = [];
      bookingsByRide[key].push({
        bookingId: b._id,
        bookingReference: b.bookingReference || `TP-${String(b._id).slice(-6).toUpperCase()}`,
        passengerId: b.passenger?._id || b.passenger,
        passengerName: b.passenger?.fullName || 'Passenger',
        passengerPhone: b.passenger?.phone || '',
        passengerCompany: b.passenger?.company || '',
        seatsBooked: Number(b.seatsBooked) || 1,
        totalFare: Number(b.totalFare) || 0,
        bookingStatus: b.bookingStatus,
        cancellationReason: b.cancellationReason || '',
        bookedAt: b.bookedAt || b.createdAt
      });
    });

    return rides.map((ride) => {
      const rideBookings = bookingsByRide[String(ride._id)] || [];
      const activeBookings = rideBookings.filter((b) => b.bookingStatus === 'active');
      const confirmedBookings = rideBookings.filter((b) => b.bookingStatus !== 'cancelled');
      const bookedSeats = confirmedBookings.reduce((sum, b) => sum + b.seatsBooked, 0);
      return {
        ...ride,
        bookedSeats,
        activeBookingsCount: activeBookings.length,
        manifest: rideBookings
      };
    });
  }

  /**
   * Get driver's authoritative passenger manifest across rides
   */
  async getDriverManifest(driverId) {
    const bookings = await Booking.find({ driver: driverId })
      .populate('passenger', 'fullName phone company')
      .populate('ride', 'pickupLocation dropLocation departureDate departureTime status availableSeats pricePerSeat')
      .sort({ createdAt: -1 })
      .lean();

    return bookings.map((b) => ({
      bookingId: b._id,
      bookingReference: b.bookingReference || `TP-${String(b._id).slice(-6).toUpperCase()}`,
      rideId: b.ride?._id || b.ride,
      pickupLocation: b.pickupLocation || b.ride?.pickupLocation || '',
      dropLocation: b.dropLocation || b.ride?.dropLocation || '',
      departureDate: b.departureDate || b.ride?.departureDate || '',
      departureTime: b.departureTime || b.ride?.departureTime || '',
      rideStatus: b.ride?.status || 'active',
      passengerId: b.passenger?._id || b.passenger,
      passengerName: b.passenger?.fullName || 'Passenger',
      passengerPhone: b.passenger?.phone || '',
      passengerCompany: b.passenger?.company || 'Not specified',
      seatsBooked: Number(b.seatsBooked) || 1,
      farePerSeat: Number(b.farePerSeat || b.ride?.pricePerSeat || 0),
      totalFare: Number(b.totalFare) || 0,
      bookingStatus: b.bookingStatus,
      cancellationReason: b.cancellationReason || '',
      bookedAt: b.bookedAt || b.createdAt
    }));
  }

  /**
   * Get passenger's authoritative bookings list
   */
  async getPassengerBookings(passengerId) {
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

    const Review = require('../models/Review');
    const bookingIds = bookings.map((b) => b._id);
    const reviews = bookingIds.length > 0 && mongoose.connection.readyState === 1
      ? await Review.find({ booking: { $in: bookingIds } }).lean()
      : [];
    const reviewByBooking = {};
    reviews.forEach((r) => {
      reviewByBooking[String(r.booking)] = {
        _id: r._id,
        rating: r.rating,
        review: r.review,
        createdAt: r.createdAt
      };
    });

    return bookings.map((b) => {
      const formatted = formatBookingRecord(b, { includeDriverContact: true, includePassengerContact: true });
      const rev = reviewByBooking[String(b._id)] || null;
      return {
        ...formatted,
        hasReview: Boolean(rev),
        review: rev
      };
    });
  }
}

module.exports = new RideService();
module.exports.formatBookingRecord = formatBookingRecord;
