/**
 * Shared booking and trip classification logic used across Passenger Dashboard
 * and My Trips so every screen agrees on Upcoming, In Progress, and History.
 */

const normalizeTime24 = (timeStr) => {
  if (!timeStr) return null;
  const clean = String(timeStr).trim().toUpperCase();
  const match = clean.match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/);
  if (!match) return null;
  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  const meridian = match[3];
  if (Number.isNaN(hours) || Number.isNaN(minutes) || minutes < 0 || minutes > 59) return null;
  if (meridian === 'PM' && hours < 12) hours += 12;
  if (meridian === 'AM' && hours === 12) hours = 0;
  if (hours < 0 || hours > 23) return null;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:00`;
};

export const parseDepartureTimestamp = (booking) => {
  if (!booking) return null;
  if (booking.departureAt) {
    const parsedAt = Date.parse(booking.departureAt);
    if (!Number.isNaN(parsedAt)) return parsedAt;
  }

  const datePart = booking.departureDate ? String(booking.departureDate).trim() : '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart)) {
    return null;
  }

  const timePart = normalizeTime24(booking.departureTime) || '23:59:59';
  const localTs = Date.parse(`${datePart}T${timePart}`);
  return Number.isNaN(localTs) ? null : localTs;
};

export const classifyPassengerBooking = (booking, nowMs = Date.now()) => {
  const rawStatus = String(booking?.rawStatus || booking?.bookingStatus || booking?.status || 'active').toLowerCase();
  const rideStatus = String(booking?.rideStatus || 'active').toLowerCase();

  if (rawStatus === 'cancelled' || rideStatus === 'cancelled') {
    return {
      tripBucket: 'history',
      displayStatus: 'Cancelled',
      canCancel: false,
      canReview: false,
      isPastPending: false,
    };
  }

  if (rawStatus === 'completed' || rideStatus === 'completed') {
    return {
      tripBucket: 'history',
      displayStatus: 'Completed',
      canCancel: false,
      canReview: !booking?.hasReview && !booking?.review,
      isPastPending: false,
    };
  }

  if (rawStatus === 'active' && rideStatus === 'in_progress') {
    return {
      tripBucket: 'in_progress',
      displayStatus: 'In Progress',
      canCancel: false,
      canReview: false,
      isPastPending: false,
    };
  }

  const departureMs = parseDepartureTimestamp(booking);
  const isPastDeparture = departureMs !== null && departureMs <= nowMs;

  if (rawStatus === 'active' && isPastDeparture) {
    return {
      tripBucket: 'history',
      displayStatus: 'Status pending',
      canCancel: rideStatus === 'active',
      canReview: false,
      isPastPending: true,
    };
  }

  return {
    tripBucket: 'upcoming',
    displayStatus: 'Confirmed',
    canCancel: rideStatus === 'active',
    canReview: false,
    isPastPending: false,
  };
};

export const sortUpcomingByDeparture = (bookings = []) => {
  return [...bookings].sort((a, b) => {
    const aTs = parseDepartureTimestamp(a);
    const bTs = parseDepartureTimestamp(b);
    if (aTs === null && bTs === null) return 0;
    if (aTs === null) return 1;
    if (bTs === null) return -1;
    return aTs - bTs;
  });
};
