const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema(
  {
    ride: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ride',
      required: true
    },
    passenger: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    driver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Driver',
      required: true
    },
    seatsBooked: {
      type: Number,
      required: true,
      default: 1
    },
    totalFare: {
      type: Number,
      required: true
    },
    bookingStatus: {
      type: String,
      enum: ['active', 'completed', 'cancelled'],
      default: 'active'
    },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'refunded'],
      default: 'pending'
    },
    bookingReference: {
      type: String,
      trim: true,
      index: true,
      default: () => `TP-${new mongoose.Types.ObjectId().toString().slice(-6).toUpperCase()}`
    },
    farePerSeat: {
      type: Number,
      default: 0
    },
    pickupLocation: {
      type: String,
      trim: true,
      default: ''
    },
    dropLocation: {
      type: String,
      trim: true,
      default: ''
    },
    departureDate: {
      type: String,
      trim: true,
      default: ''
    },
    departureTime: {
      type: String,
      trim: true,
      default: ''
    },
    departureAt: {
      type: Date
    },
    timezoneOffsetMinutes: {
      type: Number,
      default: null
    },
    meetingInstructions: {
      type: String,
      trim: true,
      default: ''
    },
    vehicleName: {
      type: String,
      trim: true,
      default: ''
    },
    vehicleNumber: {
      type: String,
      trim: true,
      default: ''
    },
    cancellationReason: {
      type: String,
      trim: true,
      default: ''
    },
    cancelledBy: {
      type: String,
      enum: ['', 'passenger', 'driver', 'admin'],
      default: ''
    },
    cancelledAt: {
      type: Date
    },
    completedAt: {
      type: Date
    },
    statusHistory: [
      {
        status: { type: String, required: true },
        actorRole: { type: String, default: 'system' },
        actorId: { type: mongoose.Schema.Types.ObjectId },
        reason: { type: String, default: '' },
        timestamp: { type: Date, default: Date.now }
      }
    ],
    bookedAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    timestamps: true,
    bufferCommands: false
  }
);

// Prevent duplicate active bookings while allowing rebooking after cancellation
bookingSchema.index(
  { passenger: 1, ride: 1 },
  {
    unique: true,
    partialFilterExpression: { bookingStatus: 'active' }
  }
);
bookingSchema.index({ driver: 1 });
bookingSchema.index({ ride: 1, bookingStatus: 1 });
bookingSchema.index({ passenger: 1, bookedAt: -1 });

const Booking = mongoose.model('Booking', bookingSchema);

module.exports = Booking;
