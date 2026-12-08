const mongoose = require('mongoose');
const { computeDepartureAt } = require('../utils/dateTime');

const pointSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point',
      required: true
    },
    coordinates: {
      type: [Number], // [longitude, latitude]
      required: true
    }
  },
  { _id: false }
);

const rideSchema = new mongoose.Schema(
  {
    driver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Driver',
      required: [true, 'Driver is required']
    },
    pickupLocation: {
      type: String,
      required: [true, 'Pickup location is required'],
      trim: true
    },
    dropLocation: {
      type: String,
      required: [true, 'Drop location is required'],
      trim: true
    },
    // GeoJSON Point location representation
    pickupPoint: {
      type: pointSchema
    },
    dropPoint: {
      type: pointSchema
    },
    departureDate: {
      type: String,
      required: [true, 'Departure date is required']
    },
    departureTime: {
      type: String,
      required: [true, 'Departure time is required'],
      index: true
    },
    departureAt: {
      type: Date,
      index: true
    },
    timezoneOffsetMinutes: {
      type: Number,
      default: null
    },
    availableSeats: {
      type: Number,
      required: [true, 'Available seats count is required'],
      min: [0, 'Available seats cannot be negative']
    },
    pricePerSeat: {
      type: Number,
      required: [true, 'Price per seat is required'],
      min: [0, 'Price per seat cannot be negative']
    },
    vehicleType: {
      type: String,
      required: [true, 'Vehicle type is required'],
      trim: true
    },
    notes: {
      type: String,
      trim: true,
      default: ''
    },
    passengers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      }
    ],
    status: {
      type: String,
      enum: ['active', 'in_progress', 'completed', 'cancelled'],
      default: 'active'
    },
    startedAt: {
      type: Date
    },
    completedAt: {
      type: Date
    },
    cancelledAt: {
      type: Date
    },
    cancellationReason: {
      type: String,
      trim: true,
      default: ''
    },
    meetingInstructions: {
      type: String,
      trim: true,
      default: ''
    },
    statusHistory: [
      {
        status: { type: String, required: true },
        actorRole: { type: String, default: 'driver' },
        actorId: { type: mongoose.Schema.Types.ObjectId },
        reason: { type: String, default: '' },
        timestamp: { type: Date, default: Date.now }
      }
    ],
    farePerSeat: {
      type: Number,
      min: [0, 'Price per seat cannot be negative']
    },
    remainingSeats: {
      type: Number,
      min: [0, 'Remaining seats cannot be negative']
    },
    driverRating: {
      type: Number,
      default: null
    },
    vehicleNumber: {
      type: String,
      trim: true
    },
    rideDistance: {
      type: Number,
      default: 0
    },
    rideDuration: {
      type: Number,
      default: 0
    },
    instantBooking: {
      type: Boolean,
      default: false
    },
    femaleFriendly: {
      type: Boolean,
      default: false
    },
    isVerifiedDriver: {
      type: Boolean,
      default: false
    },
    acService: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true
  }
);

// Pre-save hook to sync legacy fields
rideSchema.pre('save', function (next) {
  if (this.pricePerSeat !== undefined && this.farePerSeat === undefined) {
    this.farePerSeat = this.pricePerSeat;
  }
  if (this.pricePerSeat === undefined && this.farePerSeat !== undefined) {
    this.pricePerSeat = this.farePerSeat;
  }
  if (this.availableSeats !== undefined && this.remainingSeats === undefined) {
    this.remainingSeats = this.availableSeats;
  }
  if (this.availableSeats === undefined && this.remainingSeats !== undefined) {
    this.availableSeats = this.remainingSeats;
  }
  if (!this.departureAt && this.departureDate && this.departureTime) {
    const computed = computeDepartureAt({
      departureDate: this.departureDate,
      departureTime: this.departureTime,
      timezoneOffsetMinutes: this.timezoneOffsetMinutes
    });
    if (computed) {
      this.departureAt = computed;
    }
  }
  next();
});

// Create 2dsphere geospatial indexes for spatial query optimization
rideSchema.index({ pickupPoint: '2dsphere' });
rideSchema.index({ dropPoint: '2dsphere' });

// Compound index for date and time search optimization
rideSchema.index({ departureDate: 1, departureTime: 1 });

// Single-field indexes
rideSchema.index({ pickupLocation: 1 });
rideSchema.index({ dropLocation: 1 });
rideSchema.index({ departureDate: 1 });
rideSchema.index({ status: 1 });

const Ride = mongoose.model('Ride', rideSchema);

module.exports = Ride;
