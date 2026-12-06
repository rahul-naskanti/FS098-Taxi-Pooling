import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation, useOutletContext } from 'react-router-dom';
import { toast } from 'sonner';

import DriverOverview from './components/DriverOverview.jsx';
import CreateRide from './components/CreateRide.jsx';
import ActiveRides from './components/ActiveRides.jsx';
import RideRequests from './components/RideRequests.jsx';
import Earnings from './components/Earnings.jsx';
import RideHistory from './components/RideHistory.jsx';

import { userService } from '@/services/userService';
import { rideService } from '@/services/rideService';
import { dashboardService } from '@/services/dashboardService';

function DriverDashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const outletContext = useOutletContext() || {};

  const [user, setUser] = useState(outletContext.user || null);
  const [activeTab, setActiveTabState] = useState('dashboard');

  const [stats, setStats] = useState({
    ridesGiven: 0,
    monthlyEarnings: 0,
    totalPassengers: 0,
    activePools: 0,
  });

  const [activities, setActivities] = useState([
    { id: 1, text: 'Created a new pool route Ameerpet to Hitech City', time: '1 hour ago', type: 'create' },
    { id: 2, text: 'Received joining request from Passenger Vivek K.', time: '2 hours ago', type: 'request' },
    { id: 3, text: 'Completed trip Ameerpet → Hitech City, earned ₹135', time: 'Yesterday', type: 'payout' },
    { id: 4, text: 'Withdrew monthly earnings ₹4,500 to Bank', time: '3 days ago', type: 'withdrawal' },
  ]);

  const [weeklyEarnings, setWeeklyEarnings] = useState([
    { day: 'Mon', amount: 0 },
    { day: 'Tue', amount: 0 },
    { day: 'Wed', amount: 0 },
    { day: 'Thu', amount: 0 },
    { day: 'Fri', amount: 0 },
    { day: 'Sat', amount: 0 },
    { day: 'Sun', amount: 0 },
  ]);

  const maxEarnings = Math.max(...weeklyEarnings.map((d) => d.amount), 1);

  const [activeRides, setActiveRides] = useState([]);
  const [rideRequests, setRideRequests] = useState([]);

  // Create Ride Form Fields
  const [pickup, setPickup] = useState('');
  const [dropoff, setDropoff] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [seats, setSeats] = useState('3');
  const [vehicle, setVehicle] = useState('Sedan');
  const [price, setPrice] = useState('50');
  const [notes, setNotes] = useState('');
  const [formStatus, setFormStatus] = useState('');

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
    if (path.includes('/driver/create-ride')) {
      setActiveTabState('createRide');
    } else if (path.includes('/driver/active-rides')) {
      setActiveTabState('activeRides');
    } else if (path.includes('/driver/requests')) {
      setActiveTabState('requests');
    } else if (path.includes('/driver/earnings')) {
      setActiveTabState('earnings');
    } else if (path.includes('/driver/history')) {
      setActiveTabState('history');
    } else {
      setActiveTabState('dashboard');
    }
  }, [location.pathname]);

  const setActiveTab = (tab) => {
    setActiveTabState(tab);
    const routeMap = {
      dashboard: '/driver/dashboard',
      createRide: '/driver/create-ride',
      activeRides: '/driver/active-rides',
      requests: '/driver/requests',
      earnings: '/driver/earnings',
      history: '/driver/history',
    };
    if (routeMap[tab] && location.pathname !== routeMap[tab]) {
      navigate(routeMap[tab]);
    }
  };

  const userName = user ? user.fullName : 'Driver';

  const fetchDashboardStats = async () => {
    try {
      const data = await dashboardService.getDriverStats();
      if (data.success) {
        setStats(data.stats);
        if (data.rideRequests) setRideRequests(data.rideRequests);
        if (data.weeklyEarnings) setWeeklyEarnings(data.weeklyEarnings);
      }
    } catch (err) {
      console.error('Error fetching driver dashboard stats:', err);
    }
  };

  const fetchRides = async () => {
    try {
      const data = await rideService.getDriverRides();
      if (data.success) {
        const mappedRides = data.rides.map((ride) => ({
          id: ride._id,
          pickup: ride.pickupLocation,
          dropoff: ride.dropLocation,
          date: ride.departureDate,
          time: ride.departureTime,
          seats: ride.availableSeats,
          vehicle: ride.vehicleType,
          price: ride.pricePerSeat,
          passengersCount: ride.passengers ? ride.passengers.length : 0,
          status:
            ride.status === 'active'
              ? 'Active - Matching'
              : ride.status === 'cancelled'
              ? 'Cancelled'
              : 'Completed',
          notes: ride.notes,
        }));
        setActiveRides(mappedRides);
      }
    } catch (err) {
      console.error('Error fetching driver rides:', err);
    }
  };

  const refreshData = async () => {
    await Promise.all([fetchDashboardStats(), fetchRides()]);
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

  const historyList = activeRides.map((r) => ({
    id: r.id,
    route: `${r.pickup} → ${r.dropoff}`,
    date: `${r.date} (${r.time})`,
    passengers: r.passengersCount || 0,
    earned: (r.passengersCount || 0) * (r.price || 0),
    status: r.status,
  }));

  const getFormattedTime = () => {
    const now = new Date();
    let hours = now.getHours();
    const minutes = now.getMinutes();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    const minutesStr = minutes < 10 ? '0' + minutes : minutes;
    return `${hours}:${minutesStr} ${ampm}`;
  };

  const handleCreateRide = async (e) => {
    e.preventDefault();
    if (!pickup.trim() || !dropoff.trim() || !date || !time) {
      toast.error('Please fill out all required route parameters.');
      return;
    }

    setFormStatus('Registering ride pool...');

    try {
      const data = await rideService.createRide({
        pickupLocation: pickup,
        dropLocation: dropoff,
        departureDate: date,
        departureTime: time,
        availableSeats: parseInt(seats, 10),
        pricePerSeat: parseInt(price, 10),
        vehicleType: vehicle,
        notes,
      });

      if (data.success) {
        const newActivity = {
          id: Date.now(),
          text: `Created new route ${pickup} → ${dropoff}`,
          time: 'Just now',
          type: 'create',
        };
        setActivities((prev) => [newActivity, ...prev]);
        toast.success(`Ride pool published: ${pickup} → ${dropoff}`);

        setPickup('');
        setDropoff('');
        setDate('');
        setTime('');
        setSeats('3');
        setPrice('50');
        setNotes('');

        setFormStatus('Ride pool created and is now active for matching.');
        await refreshData();
        setTimeout(() => setFormStatus(''), 4000);
      }
    } catch (err) {
      toast.error(err.message || 'Failed to create ride pool');
      setFormStatus('');
    }
  };

  const handleCancelRide = async (rideId) => {
    if (!window.confirm('Are you sure you want to cancel this ride pool?')) return;

    try {
      const data = await rideService.cancelRide(rideId);
      if (data.success) {
        const newActivity = {
          id: Date.now(),
          text: 'Cancelled pool request',
          time: 'Just now',
          type: 'decline',
        };
        setActivities((prev) => [newActivity, ...prev]);
        toast.info('Ride pool cancelled.');
        await refreshData();
      }
    } catch (err) {
      toast.error(err.message || 'Failed to cancel ride');
    }
  };

  const handleAcceptRequest = (requestId, rideId, passengerName) => {
    const newActivity = {
      id: Date.now(),
      text: `✓ Confirmed ${passengerName} — ${getFormattedTime()}`,
      time: 'Just now',
      type: 'accept',
    };
    setActivities((prevAct) => [newActivity, ...prevAct]);
    setRideRequests((prev) => prev.filter((req) => req.id !== requestId));
    toast.success(`Accepted ${passengerName}`);
  };

  const handleRejectRequest = async (requestId, passengerName) => {
    const [rideId, passengerId] = requestId.split('-');
    if (!rideId || !passengerId) return;

    if (!window.confirm(`Are you sure you want to remove ${passengerName} from this ride?`)) return;

    try {
      const data = await rideService.removePassenger(rideId, passengerId);
      if (data.success) {
        const newActivity = {
          id: Date.now(),
          text: `✗ Removed ${passengerName} — ${getFormattedTime()}`,
          time: 'Just now',
          type: 'decline',
        };
        setActivities((prev) => [newActivity, ...prev]);
        setRideRequests((prev) => prev.filter((req) => req.id !== requestId));
        toast.info(`Removed ${passengerName}`);
        await refreshData();
      }
    } catch (err) {
      toast.error(err.message || 'Failed to remove passenger');
    }
  };

  return (
    <div className="space-y-6">
      {activeTab === 'dashboard' && (
        <DriverOverview
          stats={stats}
          rideRequests={rideRequests}
          handleAcceptRequest={handleAcceptRequest}
          handleRejectRequest={handleRejectRequest}
          activeRides={activeRides}
          activities={activities}
          setActiveTab={setActiveTab}
          userName={userName.split(' ')[0]}
        />
      )}

      {activeTab === 'createRide' && (
        <CreateRide
          pickup={pickup}
          setPickup={setPickup}
          dropoff={dropoff}
          setDropoff={setDropoff}
          date={date}
          setDate={setDate}
          time={time}
          setTime={setTime}
          seats={seats}
          setSeats={setSeats}
          vehicle={vehicle}
          setVehicle={setVehicle}
          price={price}
          setPrice={setPrice}
          notes={notes}
          setNotes={setNotes}
          formStatus={formStatus}
          handleCreateRide={handleCreateRide}
        />
      )}

      {activeTab === 'activeRides' && (
        <ActiveRides activeRides={activeRides} handleCancelRide={handleCancelRide} />
      )}

      {activeTab === 'requests' && (
        <RideRequests
          rideRequests={rideRequests}
          handleAcceptRequest={handleAcceptRequest}
          handleRejectRequest={handleRejectRequest}
        />
      )}

      {activeTab === 'earnings' && (
        <Earnings stats={stats} weeklyEarnings={weeklyEarnings} maxEarnings={maxEarnings} />
      )}

      {activeTab === 'history' && <RideHistory historyList={historyList} />}
    </div>
  );
}

export default DriverDashboard;
