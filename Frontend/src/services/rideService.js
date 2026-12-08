import { api } from './api';

export const rideService = {
  createRide: async (rideData) => {
    return api.post('/rides', rideData);
  },

  getAllRides: async () => {
    return api.get('/rides');
  },

  getDriverRides: async () => {
    return api.get('/rides/driver/my-rides');
  },

  getDriverManifest: async () => {
    return api.get('/rides/driver/manifest');
  },

  getPassengerBookings: async () => {
    return api.get('/bookings');
  },

  getBookingById: async (bookingId) => {
    return api.get(`/bookings/${bookingId}`);
  },

  joinRide: async (rideId, seatsBooked = 1) => {
    return api.post(`/rides/${rideId}/join`, { seatsBooked });
  },

  leaveRide: async (rideOrBookingId, reason = '') => {
    return api.post(`/rides/${rideOrBookingId}/leave`, reason ? { reason } : {});
  },

  cancelBooking: async (bookingId, reason) => {
    return api.patch(`/bookings/${bookingId}/cancel`, { reason });
  },

  startRide: async (rideId) => {
    return api.patch(`/rides/${rideId}/start`);
  },

  completeRide: async (rideId) => {
    return api.patch(`/rides/${rideId}/complete`);
  },

  cancelRide: async (rideId, reason) => {
    return api.patch(`/rides/${rideId}/cancel`, { reason });
  },

  removePassenger: async (rideId, passengerId, reason = '') => {
    return api.post(`/rides/${rideId}/remove-passenger`, { passengerId, reason });
  },

  searchRides: async (searchParams) => {
    const query = new URLSearchParams();
    Object.keys(searchParams).forEach((key) => {
      if (searchParams[key] !== undefined && searchParams[key] !== null && searchParams[key] !== '') {
        if (Array.isArray(searchParams[key])) {
          query.append(key, searchParams[key].join(','));
        } else {
          query.append(key, searchParams[key]);
        }
      }
    });
    return api.get(`/rides/search?${query.toString()}`);
  },

  getRideById: async (id) => {
    return api.get(`/rides/${id}`);
  },

  bookRide: async (bookingData, idempotencyKey) => {
    const options = idempotencyKey
      ? { headers: { 'X-Idempotency-Key': idempotencyKey } }
      : undefined;
    return api.post('/bookings', bookingData, options);
  },

  saveRide: async (rideId) => {
    return api.post('/rides/save', { rideId });
  },

  getSavedRides: async () => {
    return api.get('/passenger/saved-rides');
  },

  getRecentSearches: async () => {
    return api.get('/passenger/recent-searches');
  },

  uploadDriverDocuments: async (formData) => {
    return api.post('/drivers/documents', formData);
  },

  getDriverDocuments: async (driverId) => {
    return api.get(`/drivers/${driverId}/documents`);
  },

  submitReview: async ({ bookingId, rating, review }) => {
    return api.post('/reviews', { bookingId, rating, review });
  },

  getDriverReviews: async (driverId) => {
    return api.get(`/reviews/driver/${driverId}`);
  },

  createReport: async ({ rideId, bookingId, category, description }) => {
    return api.post('/reports', {
      ...(rideId && { rideId }),
      ...(bookingId && { bookingId }),
      category,
      description,
    });
  },

  getMyReports: async () => {
    return api.get('/reports/my');
  },

  getReportById: async (reportId) => {
    return api.get(`/reports/${reportId}`);
  }
};
