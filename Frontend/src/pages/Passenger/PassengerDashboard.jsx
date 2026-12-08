import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation, useOutletContext } from 'react-router-dom';
import { toast } from 'sonner';

import PassengerOverview from './components/PassengerOverview.jsx';
import FindRides from './components/FindRides.jsx';
import MyBookings from './components/MyBookings.jsx';
import RideHistory from './components/RideHistory.jsx';
import SavedRoutes from './components/SavedRoutes.jsx';

import { userService } from '@/services/userService';
import { rideService } from '@/services/rideService';
import { dashboardService } from '@/services/dashboardService';

function PassengerDashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const outletContext = useOutletContext() || {};

  const [user, setUser] = useState(outletContext.user || null);
  const [activeTab, setActiveTabState] = useState('dashboard');
  const [searchPickup, setSearchPickup] = useState('');
  const [searchDropoff, setSearchDropoff] = useState('');

  const [stats, setStats] = useState({
    totalRides: 0,
    moneySaved: 0,
    co2Reduced: 0,
    activePools: 0,
  });

  const [weeklySavingsData, setWeeklySavingsData] = useState([
    { day: 'Mon', amount: 0 },
    { day: 'Tue', amount: 0 },
    { day: 'Wed', amount: 0 },
    { day: 'Thu', amount: 0 },
    { day: 'Fri', amount: 0 },
    { day: 'Sat', amount: 0 },
    { day: 'Sun', amount: 0 },
  ]);

  const [activities, setActivities] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [savedRoutes, setSavedRoutes] = useState([]);
  const intervalRef = useRef(null);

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

  useEffect(() => {
    const path = location.pathname;
    if (path.includes('/passenger/find-rides')) {
      setActiveTabState('findRides');
    } else if (path.includes('/passenger/bookings')) {
      setActiveTabState('bookings');
    } else if (path.includes('/passenger/history')) {
      setActiveTabState('history');
    } else if (path.includes('/passenger/routes')) {
      setActiveTabState('routes');
    } else {
      setActiveTabState('dashboard');
    }
  }, [location.pathname]);

  const setActiveTab = (tab) => {
    setActiveTabState(tab);
    const routeMap = {
      dashboard: '/passenger/dashboard',
      findRides: '/passenger/find-rides',
      bookings: '/passenger/bookings',
      history: '/passenger/history',
      routes: '/passenger/routes',
    };
    if (routeMap[tab] && location.pathname !== routeMap[tab]) {
      navigate(routeMap[tab]);
    }
  };

  const fetchSavedRides = async () => {
    try {
      const data = await rideService.getSavedRides();
      if (data.success && data.savedRides) {
        const mappedSaved = data.savedRides.map((ride, idx) => ({
          id: ride._id || idx,
          name: `${ride.pickupLocation} → ${ride.dropLocation}`,
          pickup: ride.pickupLocation,
          dropoff: ride.dropLocation,
          matches: ride.status === 'active' ? 1 : 0,
        }));
        setSavedRoutes(mappedSaved);
      }
    } catch (err) {
      console.error('Error fetching saved rides:', err);
    }
  };

  const fetchDashboardStats = async () => {
    try {
      const data = await dashboardService.getPassengerStats();
      if (data.success) {
        setStats(data.stats);
        if (Array.isArray(data.weeklySavings) && data.weeklySavings.length > 0) {
          setWeeklySavingsData(data.weeklySavings);
        }
      }
    } catch (err) {
      console.error('Error fetching passenger dashboard stats:', err);
    }
  };

  const mapBooking = (b) => {
    const effectiveStatus = b.bookingStatus || b.status || 'active';
    const rideStatus = b.rideStatus || 'active';
    let label = 'Confirmed';
    if (effectiveStatus === 'cancelled' || rideStatus === 'cancelled') {
      label = 'Cancelled';
    } else if (effectiveStatus === 'completed' || rideStatus === 'completed') {
      label = 'Completed';
    } else if (rideStatus === 'in_progress') {
      label = 'In Progress';
    }

    const seatsBooked = Number(b.seatsBooked) || 1;
    const totalFare = Number(b.totalFare ?? b.pricePerSeat ?? 0);
    const farePerSeat = Number(b.farePerSeat ?? (totalFare / seatsBooked));

    return {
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
      time: `${b.departureTime || ''}${b.departureDate ? ` (${b.departureDate})` : ''}`,
      meetingInstructions: b.meetingInstructions || '',
      seatsBooked,
      farePerSeat,
      totalFare,
      price: totalFare,
      status: label,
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
  };

  const fetchBookings = async () => {
    try {
      const data = await rideService.getPassengerBookings();
      if (data.success && Array.isArray(data.bookings)) {
        const mapped = data.bookings.map(mapBooking);
        setBookings(mapped);

        const derivedActivities = mapped.slice(0, 5).map((item) => ({
          id: item.id,
          text:
            item.status === 'Cancelled'
              ? `Cancelled ${item.seatsBooked} seat(s) on ${item.pickup} → ${item.dropoff}`
              : item.status === 'Completed'
                ? `Completed trip with ${item.driverName} (${item.pickup} → ${item.dropoff})`
                : `Confirmed ${item.seatsBooked} seat(s) with ${item.driverName} (${item.bookingReference})`,
          time: item.bookedAt ? new Date(item.bookedAt).toLocaleDateString() : 'Recent',
          type: item.status === 'Cancelled' ? 'cancel' : item.status === 'Completed' ? 'completed' : 'joined',
        }));
        setActivities(derivedActivities);
      }
    } catch (err) {
      console.error('Error fetching passenger bookings:', err);
    }
  };

  const refreshData = async () => {
    await Promise.all([
      fetchDashboardStats(),
      fetchBookings(),
      fetchSavedRides(),
    ]);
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

  const activeBookings = bookings.filter(
    (b) => b.status === 'Confirmed' || b.status === 'In Progress'
  );

  const historyBookings = bookings.filter(
    (b) => b.status === 'Completed' || b.status === 'Cancelled'
  );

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
    cancellationReason: b.cancellationReason,
    hasReview: b.hasReview,
    review: b.review,
    rating: b.rating,
    rawBooking: b,
  }));

  const maxSavings = Math.max(...weeklySavingsData.map((d) => d.amount), 1);
  const userName = user ? user.fullName : 'Passenger';

  return (
    <div className="space-y-6">
      {activeTab === 'dashboard' && (
        <PassengerOverview
          stats={stats}
          weeklySavingsData={weeklySavingsData}
          maxSavings={maxSavings}
          upcomingRides={activeBookings}
          handleCancelBooking={(id) => {
            const target = activeBookings.find((b) => b.id === id);
            if (target) {
              navigate(`/passenger/bookings?bookingId=${id}`);
            }
          }}
          activities={activities}
          setActiveTab={setActiveTab}
          userName={userName}
        />
      )}

      {activeTab === 'findRides' && (
        <FindRides
          onBookingSuccess={refreshData}
          initialPickup={searchPickup}
          initialDropoff={searchDropoff}
        />
      )}

      {activeTab === 'bookings' && (
        <MyBookings
          upcomingRides={activeBookings}
          handleCancelBooking={handleCancelBooking}
        />
      )}

      {activeTab === 'history' && (
        <RideHistory historyList={historyList} onRefresh={refreshData} />
      )}

      {activeTab === 'routes' && (
        <SavedRoutes
          savedRoutes={savedRoutes}
          setSearchPickup={setSearchPickup}
          setSearchDropoff={setSearchDropoff}
          setActiveTab={setActiveTab}
        />
      )}
    </div>
  );
}

export default PassengerDashboard;
