import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation, useOutletContext, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';

import PassengerOverview from './components/PassengerOverview.jsx';
import FindRides from './components/FindRides.jsx';
import MyBookings from './components/MyBookings.jsx';

import { userService } from '@/services/userService';
import { rideService } from '@/services/rideService';
import { dashboardService } from '@/services/dashboardService';
import { classifyPassengerBooking, sortUpcomingByDeparture } from './utils/tripStatus';

function PassengerDashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const outletContext = useOutletContext() || {};

  const [user, setUser] = useState(outletContext.user || null);
  const [searchPickup, setSearchPickup] = useState('');
  const [searchDropoff, setSearchDropoff] = useState('');

  const [stats, setStats] = useState({
    totalRides: 0,
    moneySaved: 0,
    co2Reduced: 0,
    activePools: 0,
  });

  const [weeklySavingsData, setWeeklySavingsData] = useState([]);
  const [activities, setActivities] = useState([]);
  const [bookings, setBookings] = useState([]);

  const [isLoadingBookings, setIsLoadingBookings] = useState(true);
  const [bookingsError, setBookingsError] = useState('');
  const [statsError, setStatsError] = useState('');

  const intervalRef = useRef(null);
  const hasLoadedBookingsRef = useRef(false);

  useEffect(() => {
    if (outletContext.user) {
      setUser(outletContext.user);
      return;
    }
    const fetchUserData = async () => {
      try {
        const data = await userService.getCurrentUser();
        if (data.success) {
          setUser(data.user);
        }
      } catch (err) {
        console.error('Error fetching user data', err);
      }
    };
    fetchUserData();
  }, [outletContext.user]);

  const getSectionFromPath = (path) => {
    if (path.includes('/passenger/find-rides') || path.includes('/passenger/routes')) {
      return 'findRides';
    }
    if (path.includes('/passenger/bookings') || path.includes('/passenger/history')) {
      return 'myTrips';
    }
    return 'dashboard';
  };

  const activeSection = getSectionFromPath(location.pathname);

  const fetchDashboardStats = async () => {
    try {
      const data = await dashboardService.getPassengerStats();
      if (data.success) {
        setStatsError('');
        setStats(data.stats);
        if (Array.isArray(data.weeklySavings)) {
          setWeeklySavingsData(data.weeklySavings);
        }
      } else {
        setStatsError(data.message || 'Could not load dashboard metrics.');
      }
    } catch (err) {
      setStatsError(err.message || 'Could not load dashboard metrics.');
    }
  };

  const mapBooking = (b) => {
    const effectiveStatus = b.bookingStatus || b.status || 'active';
    const rideStatus = b.rideStatus || 'active';
    const seatsBooked = Number(b.seatsBooked) || 1;
    const totalFare = Number(b.totalFare ?? b.pricePerSeat ?? 0);
    const farePerSeat = Number(b.farePerSeat ?? totalFare / seatsBooked);

    const base = {
      id: b.bookingId || b._id,
      bookingId: b.bookingId || b._id,
      bookingReference: b.bookingReference || `TP-${String(b._id).slice(-6).toUpperCase()}`,
      rideId: b.rideId || b.ride,
      driverName: b.driver?.fullName || 'Assigned Driver',
      driverPhone: b.driver?.phone || '',
      driverCompany: b.driver?.vehicleName || '',
      driverRating: b.driver?.averageRating ?? null,
      driverReviewCount: b.driver?.reviewCount || 0,
      vehicleType: b.vehicleType || '',
      vehicleName: b.vehicleName || b.driver?.vehicleName || '',
      vehicleNumber: b.vehicleNumber || b.driver?.vehicleNumber || '',
      vehicle:
        b.vehicleName || b.driver?.vehicleName
          ? `${b.vehicleName || b.driver.vehicleName}${b.vehicleNumber || b.driver?.vehicleNumber ? ` (${b.vehicleNumber || b.driver.vehicleNumber})` : ''}`
          : b.vehicleType || 'Shared Ride',
      pickup: b.pickupLocation || '',
      dropoff: b.dropLocation || '',
      departureDate: b.departureDate || '',
      departureTime: b.departureTime || '',
      departureAt: b.departureAt || null,
      timezoneOffsetMinutes: b.timezoneOffsetMinutes ?? null,
      time: `${b.departureTime || ''}${b.departureDate ? ` (${b.departureDate})` : ''}`,
      meetingInstructions: b.meetingInstructions || '',
      seatsBooked,
      farePerSeat,
      totalFare,
      price: totalFare,
      rawStatus: effectiveStatus,
      rideStatus,
      paymentStatus: b.paymentStatus || 'pending',
      cancellationReason: b.cancellationReason || '',
      cancelledBy: b.cancelledBy || '',
      bookedAt: b.bookedAt || b.createdAt,
      statusHistory: b.statusHistory || [],
      hasReview: Boolean(b.hasReview || b.review),
      review: b.review || null,
      rating: b.review?.rating || null,
    };

    const classification = classifyPassengerBooking(base);
    return {
      ...base,
      status: classification.displayStatus,
      tripBucket: classification.tripBucket,
      canCancel: classification.canCancel,
      canReview: classification.canReview,
      isPastPending: classification.isPastPending,
    };
  };

  const fetchBookings = async ({ showLoader = false } = {}) => {
    if (showLoader || !hasLoadedBookingsRef.current) {
      setIsLoadingBookings(true);
    }
    try {
      const data = await rideService.getPassengerBookings();
      if (data.success && Array.isArray(data.bookings)) {
        setBookingsError('');
        hasLoadedBookingsRef.current = true;
        const mapped = data.bookings.map(mapBooking);
        setBookings(mapped);

        const derivedActivities = mapped.slice(0, 5).map((item) => ({
          id: item.id,
          text:
            item.status === 'Cancelled'
              ? `Cancelled ${item.seatsBooked} seat(s) on ${item.pickup} → ${item.dropoff}`
              : item.status === 'Completed'
                ? `Completed trip with ${item.driverName} (${item.pickup} → ${item.dropoff})`
                : item.status === 'Status pending'
                  ? `Status pending for ${item.pickup} → ${item.dropoff} (${item.bookingReference})`
                  : item.status === 'In Progress'
                    ? `Trip in progress with ${item.driverName} (${item.pickup} → ${item.dropoff})`
                    : `Confirmed ${item.seatsBooked} seat(s) with ${item.driverName} (${item.bookingReference})`,
          time: item.bookedAt ? new Date(item.bookedAt).toLocaleDateString() : 'Recent',
          type:
            item.status === 'Cancelled'
              ? 'cancel'
              : item.status === 'Completed'
                ? 'completed'
                : 'joined',
        }));
        setActivities(derivedActivities);
      } else {
        setBookingsError(data.message || 'Failed to load your trips.');
      }
    } catch (err) {
      setBookingsError(err.message || 'Failed to load your trips.');
    } finally {
      setIsLoadingBookings(false);
    }
  };

  const refreshData = async ({ showLoader = false } = {}) => {
    await Promise.all([fetchDashboardStats(), fetchBookings({ showLoader })]);
  };

  useEffect(() => {
    if (user) {
      refreshData();
      intervalRef.current = setInterval(() => {
        refreshData();
      }, 20000);
      return () => {
        if (intervalRef.current) clearInterval(intervalRef.current);
      };
    }
  }, [user]);

  const handleCancelBooking = async (bookingId, reason) => {
    const cleanReason = String(reason || '').trim();
    if (cleanReason.length < 3) {
      toast.error('Please enter a cancellation reason (at least 3 characters).');
      return false;
    }

    try {
      const data = await rideService.cancelBooking(bookingId, cleanReason);
      if (data.success) {
        toast.info('Booking cancelled and seats restored.');
        await refreshData();
        return true;
      }
    } catch (err) {
      toast.error(err.message || 'Failed to cancel booking');
    }
    return false;
  };

  const upcomingBookings = sortUpcomingByDeparture(
    bookings.filter((b) => b.tripBucket === 'upcoming')
  );
  const inProgressBookings = bookings.filter((b) => b.tripBucket === 'in_progress');
  const historyBookings = bookings.filter((b) => b.tripBucket === 'history');

  const historyList = historyBookings.map((b) => ({
    id: b.id,
    bookingId: b.bookingId,
    rideId: b.rideId,
    bookingReference: b.bookingReference,
    driver: b.driverName,
    route: `${b.pickup} → ${b.dropoff}`,
    date: b.time || 'N/A',
    seatsBooked: b.seatsBooked,
    fare: b.totalFare,
    status: b.status,
    canCancel: b.canCancel,
    canReview: b.canReview,
    isPastPending: b.isPastPending,
    cancellationReason: b.cancellationReason,
    hasReview: b.hasReview,
    review: b.review,
    rating: b.rating,
    rawBooking: b,
  }));

  const bookingIdParam = searchParams.get('bookingId') || '';
  const deepLinkedBooking = bookingIdParam
    ? bookings.find((b) => String(b.id) === bookingIdParam || String(b.bookingId) === bookingIdParam)
    : null;

  const rawTabParam = searchParams.get('tab');
  const myTripsTab = ['upcoming', 'in_progress', 'history'].includes(rawTabParam)
    ? rawTabParam
    : location.pathname.includes('/passenger/history')
      ? 'history'
      : deepLinkedBooking
        ? deepLinkedBooking.tripBucket
        : 'upcoming';

  const handleMyTripsTabChange = (nextTab, { preserveBookingId = false } = {}) => {
    const next = new URLSearchParams();
    next.set('tab', nextTab);
    if (preserveBookingId && bookingIdParam) {
      next.set('bookingId', bookingIdParam);
    }
    navigate(`/passenger/bookings?${next.toString()}`);
  };

  const userName = user ? user.fullName : 'Passenger';
  const isRoutesMode = location.pathname.includes('/passenger/routes');

  return (
    <div className="space-y-6">
      {activeSection === 'dashboard' && (
        <PassengerOverview
          stats={stats}
          weeklySavingsData={weeklySavingsData}
          upcomingRides={upcomingBookings}
          inProgressRides={inProgressBookings}
          activities={activities}
          isLoading={isLoadingBookings}
          errorMessage={bookingsError || statsError}
          onRefresh={() => refreshData({ showLoader: true })}
          userName={userName}
        />
      )}

      {activeSection === 'findRides' && (
        <FindRides
          onBookingSuccess={() => refreshData()}
          initialPickup={searchPickup}
          initialDropoff={searchDropoff}
          defaultShowSavedRoutes={isRoutesMode}
        />
      )}

      {activeSection === 'myTrips' && (
        <MyBookings
          allBookings={bookings}
          upcomingTrips={upcomingBookings}
          inProgressTrips={inProgressBookings}
          historyList={historyList}
          activeTab={myTripsTab}
          onTabChange={handleMyTripsTabChange}
          isLoadingBookings={isLoadingBookings}
          bookingsError={bookingsError}
          onRefresh={() => refreshData({ showLoader: true })}
          handleCancelBooking={handleCancelBooking}
        />
      )}
    </div>
  );
}

export default PassengerDashboard;
