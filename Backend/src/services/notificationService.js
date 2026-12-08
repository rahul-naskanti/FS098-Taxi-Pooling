const Notification = require('../models/Notification');

class NotificationService {
  /**
   * Persist one or more notifications safely when DB is connected or Notification is mocked
   */
  async createNotifications(records = []) {
    if (!Array.isArray(records) || records.length === 0) return { processed: true, count: 0 };
    try {
      await Notification.insertMany(records);
      return { processed: true, count: records.length };
    } catch (err) {
      console.error('Failed to create notification records:', err.message);
      return { processed: false, count: 0 };
    }
  }

  /**
   * Process booking confirmation notification in background worker or synchronously
   */
  async sendBookingConfirmation(payload) {
    const {
      passengerId,
      driverId,
      pickupLocation,
      dropLocation,
      seatsBooked = 1,
      bookingId = null,
      rideId = null
    } = payload;

    const notificationsToCreate = [];

    if (passengerId) {
      notificationsToCreate.push({
        user: passengerId,
        userModel: 'User',
        title: 'Booking Confirmed',
        message: `Your instant booking (${seatsBooked} seat${seatsBooked > 1 ? 's' : ''}) from ${pickupLocation || 'origin'} to ${dropLocation || 'destination'} is confirmed.`,
        type: 'join',
        relatedBooking: bookingId || undefined,
        relatedRide: rideId || undefined,
        link: bookingId ? `/passenger/bookings?bookingId=${bookingId}` : '/passenger/bookings'
      });
    }

    if (driverId) {
      notificationsToCreate.push({
        user: driverId,
        userModel: 'Driver',
        title: 'New Passenger Booking',
        message: `A passenger confirmed ${seatsBooked} seat${seatsBooked > 1 ? 's' : ''} on your ride from ${pickupLocation || 'origin'} to ${dropLocation || 'destination'}.`,
        type: 'join',
        relatedBooking: bookingId || undefined,
        relatedRide: rideId || undefined,
        link: '/driver/requests'
      });
    }

    return await this.createNotifications(notificationsToCreate);
  }

  /**
   * Process driver verification notification
   */
  async sendDriverVerificationStatus(payload) {
    const { driverId, status, reason } = payload;

    if (driverId) {
      await this.createNotifications([
        {
          user: driverId,
          userModel: 'Driver',
          title: `Verification Status Updated: ${String(status || '').toUpperCase()}`,
          message:
            status === 'verified'
              ? 'Congratulations! Your driver account has been verified. You can now create ride pools.'
              : `Your driver verification was rejected. Reason: ${reason || 'Incomplete documentation'}. You can resubmit documents from your Profile.`,
          type: 'verification',
          link: '/driver/profile'
        }
      ]);
    }

    return { processed: true };
  }
}

module.exports = new NotificationService();
