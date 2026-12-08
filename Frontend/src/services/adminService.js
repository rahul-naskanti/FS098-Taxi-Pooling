import { api } from './api';

export const adminService = {
  getDashboardStats: async () => {
    return api.get('/admin/dashboard-stats');
  },

  getRecentActivity: async () => {
    return api.get('/admin/recent-activity');
  },

  getUsers: async ({ page = 1, limit = 10, search = '', status = '' } = {}) => {
    return api.get(`/admin/users?page=${page}&limit=${limit}&search=${encodeURIComponent(search)}&status=${status}`);
  },

  getDrivers: async ({ page = 1, limit = 10, search = '', verificationStatus = '', status = '', sortBy = 'newest' } = {}) => {
    return api.get(`/admin/drivers?page=${page}&limit=${limit}&search=${encodeURIComponent(search)}&verificationStatus=${verificationStatus}&status=${status}&sortBy=${sortBy}`);
  },

  updateVerificationStatus: async (driverId, { status, rejectionReason = '' }) => {
    return api.patch(`/admin/drivers/${driverId}/verify`, { status, rejectionReason });
  },

  toggleUserStatus: async (userId, reason = '') => {
    return api.patch(`/admin/users/${userId}/toggle-status`, reason ? { reason } : {});
  },

  getRevenueAnalytics: async () => {
    return api.get('/admin/revenue');
  },

  getRides: async ({ page = 1, limit = 10, search = '', status = '', bookingStatus = '', filter = '', sortBy = 'newest' } = {}) => {
    return api.get(
      `/admin/rides?page=${page}&limit=${limit}&search=${encodeURIComponent(search)}&status=${status}&bookingStatus=${bookingStatus}&filter=${filter}&sortBy=${sortBy}`
    );
  },

  getBookings: async ({ page = 1, limit = 10 } = {}) => {
    return api.get(`/admin/bookings?page=${page}&limit=${limit}`);
  },

  getReports: async ({ page = 1, limit = 20, status = '', category = '' } = {}) => {
    return api.get(
      `/reports/admin/queue?page=${page}&limit=${limit}&status=${status}&category=${category}`
    );
  },

  updateReport: async (reportId, { status, assignedTo, resolutionNotes }) => {
    return api.patch(`/reports/${reportId}/admin`, {
      status,
      assignedTo,
      resolutionNotes,
    });
  }
};
