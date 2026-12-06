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

  const [activities, setActivities] = useState([
    { id: 1, text: 'New pool match found on Kukatpally route', time: '2 hours ago', type: 'match' },
    { id: 2, text: 'Completed commute with Driver Rahul S.', time: '2 days ago', type: 'completed' },
    { id: 3, text: 'Saved ₹150 on Ameerpet route', time: '3 days ago', type: 'savings' },
    { id: 4, text: 'Updated corporate email verification', time: '5 days ago', type: 'system' },
  ]);

  const weeklySavingsData = [
    { day: 'Mon', amount: 120 },
    { day: 'Tue', amount: 150 },
    { day: 'Wed', amount: 90 },
    { day: 'Thu', amount: 180 },
    { day: 'Fri', amount: 200 },
    { day: 'Sat', amount: 50 },
    { day: 'Sun', amount: 0 },
  ];
  const maxSavings = Math.max(...weeklySavingsData.map((d) => d.amount), 1);

  const [availableRides, setAvailableRides] = useState([]);
  const [upcomingRides, setUpcomingRides] = useState([]);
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
          name: `Saved Route #${idx + 1}`,
          pickup: ride.pickupLocation,
          dropoff: ride.dropLocation,
          matches: 1,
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
      }
    } catch (err) {
      console.error('Error fetching passenger dashboard stats:', err);
    }
  };

  const fetchAvailableRides = async () => {
    try {
      const data = await rideService.getAllRides();
      if (data.success) {
        const currentUserId = user ? user.id || user._id : '';
        const mappedRides = data.rides.map((ride) => ({
          id: ride._id,
          driverName: ride.driver ? ride.driver.fullName : 'Verified Driver',
          driverCompany: ride.driver && ride.driver.vehicleName ? ride.driver.vehicleName : 'Verified Commuter',
          driverRating: 4.9,
          vehicle:
            ride.driver && ride.driver.vehicleNumber
              ? `${ride.driver.vehicleName} (${ride.driver.vehicleNumber})`
              : ride.vehicleType,
          pickup: ride.pickupLocation,
          dropoff: ride.dropLocation,
          time: ride.departureTime,
          date: ride.departureDate,
          seats: ride.availableSeats,
          price: ride.pricePerSeat,
          joined: ride.passengers ? ride.passengers.includes(currentUserId) : false,
        }));
        setAvailableRides(mappedRides);
      }
    } catch (err) {
      console.error('Error fetching available rides:', err);
    }
  };

  const fetchBookings = async () => {
    try {
      const data = await rideService.getPassengerBookings();
      if (data.success) {
        const mappedBookings = data.bookings.map((b) => ({
          id: b._id,
          driverName: b.driver ? b.driver.fullName : 'Verified Driver',
          driverCompany: b.driver && b.driver.vehicleName ? b.driver.vehicleName : 'Verified Commuter',
          vehicle:
            b.driver && b.driver.vehicleNumber
              ? `${b.driver.vehicleName} (${b.driver.vehicleNumber})`
              : b.vehicleType,
          pickup: b.pickupLocation,
          dropoff: b.dropLocation,
          time: `${b.departureTime} (${b.departureDate})`,
          status: b.status === 'active' ? 'Confirmed' : b.status === 'cancelled' ? 'Cancelled' : 'Completed',
          price: b.pricePerSeat,
        }));
        setUpcomingRides(mappedBookings);
      }
    } catch (err) {
      console.error('Error fetching passenger bookings:', err);
    }
  };

  const refreshData = async () => {
    await Promise.all([
      fetchDashboardStats(),
      fetchAvailableRides(),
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

  const handleJoinRide = async (rideId) => {
    try {
      const data = await rideService.joinRide(rideId);
      if (data.success) {
        const joinedRide = availableRides.find((r) => r.id === rideId);
        const newActivity = {
          id: Date.now(),
          text: `Joined ${joinedRide ? joinedRide.driverName : 'Driver'}'s ride to ${
            joinedRide ? joinedRide.dropoff : 'destination'
          }`,
          time: 'Just now',
          type: 'joined',
        };
        setActivities((prev) => [newActivity, ...prev]);
        toast.success('Joined ride pool successfully!');
        await refreshData();
      }
    } catch (err) {
      toast.error(err.message || 'Failed to join ride pool');
    }
  };

  const handleCancelBooking = async (bookingId) => {
    if (!window.confirm('Are you sure you want to cancel this booking?')) return;

    try {
      const data = await rideService.leaveRide(bookingId);
      if (data.success) {
        const newActivity = {
          id: Date.now(),
          text: 'Cancelled pool request',
          time: 'Just now',
          type: 'cancel',
        };
        setActivities((prev) => [newActivity, ...prev]);
        toast.info('Booking cancelled and seat released.');
        await refreshData();
      }
    } catch (err) {
      toast.error(err.message || 'Failed to cancel booking');
    }
  };

  const historyList = upcomingRides.map((b) => ({
    id: b.id,
    driver: b.driverName || 'Verified Driver',
    route: `${b.pickup} → ${b.dropoff}`,
    date: b.time || 'N/A',
    fare: b.price || 0,
    status: b.status || 'Completed',
    rating: 5,
  }));

  const userName = user ? user.fullName : 'Passenger';

  return (
    <div className="space-y-6">
      {activeTab === 'dashboard' && (
        <PassengerOverview
          stats={stats}
          weeklySavingsData={weeklySavingsData}
          maxSavings={maxSavings}
          upcomingRides={upcomingRides}
          handleCancelBooking={handleCancelBooking}
          activities={activities}
          setActiveTab={setActiveTab}
          userName={userName}
        />
      )}

      {activeTab === 'findRides' && (
        <FindRides
          handleJoinRide={handleJoinRide}
          onBookingSuccess={refreshData}
          initialPickup={searchPickup}
          initialDropoff={searchDropoff}
        />
      )}

      {activeTab === 'bookings' && (
        <MyBookings
          upcomingRides={upcomingRides}
          handleCancelBooking={handleCancelBooking}
        />
      )}

      {activeTab === 'history' && <RideHistory historyList={historyList} />}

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
