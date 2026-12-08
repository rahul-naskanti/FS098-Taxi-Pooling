const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const documentMetadataSchema = new mongoose.Schema(
  {
    publicId: { type: String, default: '' },
    secureUrl: { type: String, default: '' },
    resourceType: { type: String, default: 'image' },
    uploadedAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const driverSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true
    },
    password: {
      type: String,
      required: [true, 'Password is required']
    },
    vehicleName: {
      type: String,
      required: [true, 'Vehicle model name is required'],
      trim: true
    },
    vehicleNumber: {
      type: String,
      required: [true, 'Vehicle plate number is required'],
      trim: true
    },
    licenseNumber: {
      type: String,
      required: [true, 'Driver license number is required'],
      trim: true
    },
    availableSeats: {
      type: Number,
      default: 0
    },
    company: {
      type: String,
      trim: true,
      default: ''
    },
    sosContact: {
      type: String,
      trim: true,
      default: ''
    },
    verificationStatus: {
      type: String,
      enum: ['pending', 'verified', 'rejected'],
      default: 'pending'
    },
    rejectionReason: {
      type: String,
      default: ''
    },
    isVerified: {
      type: Boolean,
      default: false
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    verifiedAt: {
      type: Date,
      default: null
    },
    verificationHistory: [
      {
        status: { type: String, required: true },
        reason: { type: String, default: '' },
        adminId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        adminName: { type: String, default: '' },
        timestamp: { type: Date, default: Date.now }
      }
    ],
    isActive: {
      type: Boolean,
      default: true
    },
    statusHistory: [
      {
        isActive: { type: Boolean, required: true },
        reason: { type: String, default: '' },
        adminId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        adminName: { type: String, default: '' },
        timestamp: { type: Date, default: Date.now }
      }
    ],
    averageRating: {
      type: Number,
      default: null
    },
    reviewCount: {
      type: Number,
      default: 0
    },
    licenseDocument: {
      type: documentMetadataSchema,
      default: () => ({})
    },
    rcDocument: {
      type: documentMetadataSchema,
      default: () => ({})
    },
    uploadedDocuments: {
      licenseImage: { type: String, default: '' },
      rcDocument: { type: String, default: '' },
      idProof: { type: String, default: '' }
    },
    role: {
      type: String,
      default: 'driver'
    }
  },
  {
    timestamps: true
  }
);

// Hash password before saving to database
driverSchema.pre('save', async function (next) {
  if (!this.isModified('password')) {
    return next();
  }
  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Compare entered password with hashed password in database
driverSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

const Driver = mongoose.model('Driver', driverSchema);

module.exports = Driver;
