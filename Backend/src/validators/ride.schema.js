const { z } = require('zod');

const coordinateSchema = z.object({
  latitude: z.coerce.number({ required_error: 'Latitude is required' }).min(-90, 'Latitude must be between -90 and 90').max(90, 'Latitude must be between -90 and 90'),
  longitude: z.coerce.number({ required_error: 'Longitude is required' }).min(-180, 'Longitude must be between -180 and 180').max(180, 'Longitude must be between -180 and 180')
});

const createRideSchema = z.object({
  pickupLocation: z.string({ required_error: 'Pickup location is required' }).trim().min(2, 'Pickup location must be at least 2 characters'),
  dropLocation: z.string({ required_error: 'Drop location is required' }).trim().min(2, 'Drop location must be at least 2 characters'),
  departureDate: z.string({ required_error: 'Departure date is required' }).trim().min(1, 'Departure date is required'),
  departureTime: z.string({ required_error: 'Departure time is required' }).trim().min(1, 'Departure time is required'),
  departureAt: z.string().datetime({ offset: true, message: 'Invalid ISO departure timestamp' }).optional(),
  timezoneOffsetMinutes: z.coerce.number().int().min(-720).max(840).optional(),
  availableSeats: z.coerce.number({ required_error: 'Available seats count is required' }).int().min(1, 'Available seats must be at least 1').max(10, 'Available seats cannot exceed 10'),
  pricePerSeat: z.coerce.number({ required_error: 'Price per seat is required' }).min(0, 'Price per seat cannot be negative'),
  vehicleType: z.string({ required_error: 'Vehicle type is required' }).trim().min(2, 'Vehicle type is required'),
  pickupCoordinates: coordinateSchema.optional(),
  dropCoordinates: coordinateSchema.optional(),
  notes: z.string().trim().optional(),
  meetingInstructions: z.string().trim().max(300, 'Meeting instructions cannot exceed 300 characters').optional(),
  vehicleNumber: z.string().trim().max(30).optional(),
  instantBooking: z.boolean().optional(),
  femaleFriendly: z.boolean().optional(),
  acService: z.boolean().optional()
}).strict({ message: 'Unexpected extra fields submitted during ride creation' });

const joinRideBodySchema = z.object({
  seatsBooked: z.coerce.number().int().min(1, 'At least 1 seat is required').max(8, 'Cannot book more than 8 seats at once').optional()
}).strict();

const createBookingSchema = z.object({
  rideId: z.string({ required_error: 'Ride ID is required' }).regex(/^[0-9a-fA-F]{24}$/, { message: 'Invalid ride ID format' }),
  seatsBooked: z.coerce.number().int().min(1, 'At least 1 seat is required').max(8, 'Cannot book more than 8 seats at once').optional().default(1),
  totalFare: z.coerce.number().min(0).optional(),
  meetingInstructions: z.string().trim().max(300).optional()
});

const cancelBookingSchema = z.object({
  reason: z.string().trim().min(3, 'Please provide a cancellation reason (at least 3 characters)').max(500).optional()
});

const cancelRideSchema = z.object({
  reason: z.string({ required_error: 'Cancellation reason is required' }).trim().min(3, 'Cancellation reason must be at least 3 characters').max(500)
});

const adminVerifyDriverSchema = z.object({
  status: z.enum(['verified', 'rejected']),
  rejectionReason: z.string().trim().max(500).optional()
}).superRefine((data, ctx) => {
  if (data.status === 'rejected' && (!data.rejectionReason || data.rejectionReason.trim().length < 3)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['rejectionReason'],
      message: 'Rejection reason must be at least 3 characters when rejecting a driver'
    });
  }
});

const adminToggleStatusSchema = z.object({
  reason: z.string().trim().max(500).optional()
});

const createReviewSchema = z.object({
  bookingId: z.string({ required_error: 'Booking ID is required' }).regex(/^[0-9a-fA-F]{24}$/, { message: 'Invalid booking ID format' }),
  rating: z.coerce.number({ required_error: 'Rating is required' }).int('Rating must be a whole number').min(1, 'Minimum rating is 1').max(5, 'Maximum rating is 5'),
  review: z.string().trim().max(500, 'Review cannot exceed 500 characters').optional().default('')
});

const createReportSchema = z.object({
  rideId: z.string().regex(/^[0-9a-fA-F]{24}$/, { message: 'Invalid ride ID format' }).optional(),
  bookingId: z.string().regex(/^[0-9a-fA-F]{24}$/, { message: 'Invalid booking ID format' }).optional(),
  category: z.enum([
    'safety',
    'payment_fare',
    'driver_behavior',
    'passenger_behavior',
    'vehicle_condition',
    'cancellation_dispute',
    'other'
  ]),
  description: z.string({ required_error: 'Description is required' }).trim().min(10, 'Please provide at least 10 characters describing the issue').max(1000)
}).superRefine((data, ctx) => {
  if (!data.rideId && !data.bookingId) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['rideId'],
      message: 'A rideId or bookingId is required to submit a problem report'
    });
  }
});

const updateReportAdminSchema = z.object({
  status: z.enum(['open', 'in_review', 'resolved', 'dismissed']).optional(),
  assignedTo: z.string().trim().max(100).optional(),
  resolutionNotes: z.string().trim().max(1000).optional()
});

const searchRideSchema = z.object({
  pickup: z.string().trim().optional(),
  drop: z.string().trim().optional(),
  date: z.string().trim().optional(),
  passengers: z.coerce.number().int().min(1).optional().default(1),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  vehicleType: z.string().trim().optional(),
  rating: z.coerce.number().min(1).max(5).optional(),
  verifiedOnly: z.enum(['true', 'false']).optional(),
  instantOnly: z.enum(['true', 'false']).optional(),
  femaleFriendlyOnly: z.enum(['true', 'false']).optional(),
  acFilter: z.string().trim().optional(),
  timeRange: z.string().trim().optional()
});

const nearbyRideQuerySchema = z.object({
  latitude: z.coerce.number({ required_error: 'Latitude parameter is required' }).min(-90, 'Latitude must be between -90 and 90').max(90, 'Latitude must be between -90 and 90'),
  longitude: z.coerce.number({ required_error: 'Longitude parameter is required' }).min(-180, 'Longitude must be between -180 and 180').max(180, 'Longitude must be between -180 and 180'),
  radiusKm: z.coerce.number().min(0.1, 'Radius must be greater than 0').max(500, 'Radius cannot exceed 500 km').optional().default(5),
  limit: z.coerce.number().int().min(1).max(100).optional().default(10)
});

const updateRideSchema = createRideSchema.partial();

module.exports = {
  coordinateSchema,
  createRideSchema,
  joinRideBodySchema,
  createBookingSchema,
  cancelBookingSchema,
  cancelRideSchema,
  adminVerifyDriverSchema,
  adminToggleStatusSchema,
  createReviewSchema,
  createReportSchema,
  updateReportAdminSchema,
  searchRideSchema,
  nearbyRideQuerySchema,
  updateRideSchema
};
