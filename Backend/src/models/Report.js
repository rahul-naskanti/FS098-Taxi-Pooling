const mongoose = require('mongoose');

const reportSchema = new mongoose.Schema(
  {
    reporter: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      refPath: 'reporterModel'
    },
    reporterModel: {
      type: String,
      required: true,
      enum: ['User', 'Driver']
    },
    reporterRole: {
      type: String,
      required: true,
      enum: ['passenger', 'driver']
    },
    ride: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ride'
    },
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking'
    },
    category: {
      type: String,
      required: true,
      enum: [
        'safety',
        'payment_fare',
        'driver_behavior',
        'passenger_behavior',
        'vehicle_condition',
        'cancellation_dispute',
        'other'
      ]
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 1000
    },
    status: {
      type: String,
      enum: ['open', 'in_review', 'resolved', 'dismissed'],
      default: 'open'
    },
    assignedTo: {
      type: String,
      trim: true,
      default: ''
    },
    resolutionNotes: {
      type: String,
      trim: true,
      default: ''
    },
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    resolvedAt: {
      type: Date,
      default: null
    },
    statusHistory: [
      {
        status: { type: String, required: true },
        actorRole: { type: String, default: 'system' },
        actorName: { type: String, default: '' },
        note: { type: String, default: '' },
        timestamp: { type: Date, default: Date.now }
      }
    ]
  },
  {
    timestamps: true
  }
);

reportSchema.index({ reporter: 1, createdAt: -1 });
reportSchema.index({ status: 1, createdAt: -1 });

const Report = mongoose.model('Report', reportSchema);

module.exports = Report;
