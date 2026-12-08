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
    settledPayout: 0,
    collectedPayment: 0,
    estimatedGrossFare: 0,
    completedGrossFare: 0,
    estimatedCommission: 0,
    estimatedNetEarnings: 0,
    totalPassengers: 0,
    activePools: 0,
  });

  const [earningsSummary, setEarningsSummary] = useState(null);
  const [activities, setActivities] = useState([]);
  const [weeklyEarnings, setWeeklyEarnings] = useState([
    { day: 'Mon', amount: 0, settledAmount: 0 },
    { day: 'Tue', amount: 0, settledAmount: 0 },
    { day: 'Wed', amount: 0, settledAmount: 0 },
    { day: 'Thu', amount: 0, settledAmount: 0 },
    { day: 'Fri', amount: 0, settledAmount: 0 },
    { day: 'Sat', amount: 0, settledAmount: 0 },
    { day: 'Sun', amount: 0, settledAmount: 0 },
  ]);

  const [allRides, setAllRides] = useState([]);
  const [manifestEntries, setManifestEntries] = useState([]);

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
  const [isDuplicateDraft, setIsDuplicateDraft] = useState(false);
  const [draftConfirmed, setDraftConfirmed] = useState(true);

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
        if (data.earningsSummary) setEarningsSummary(data.earningsSummary);
        if (data.weeklyEarnings) setWeeklyEarnings(data.weeklyEarnings);
      }
    } catch (err) {
      console.error('Error fetching driver dashboard stats:', err);
    }
  };

  const fetchRidesAndManifest = async () => {
    try {
      const [ridesRes, manifestRes] = await Promise.all([
        rideService.getDriverRides(),
        rideService.getDriverManifest(),
      ]);

      if (ridesRes.success) {
        const mappedRides = ridesRes.rides.map((ride) => {
          const confirmedBookings = (ride.manifest || []).filter((b) => b.bookingStatus !== 'cancelled');
          const bookedSeats =
            ride.bookedSeats !== undefined
              ? ride.bookedSeats
              : confirmedBookings.reduce((s, b) => s + (b.seatsBooked || 1), 0);
          const estimatedRevenue = confirmedBookings.reduce((s, b) => s + (b.totalFare || 0), 0);

          let statusLabel = 'Active - Matching';
          if (ride.status === 'in_progress') statusLabel = 'In Progress';
          else if (ride.status === 'completed') statusLabel = 'Completed';
          else if (ride.status === 'cancelled') statusLabel = 'Cancelled';

          return {
            id: ride._id,
            pickup: ride.pickupLocation,
            dropoff: ride.dropLocation,
            date: ride.departureDate,
            time: ride.departureTime,
            seats: ride.availableSeats,
            bookedSeats,
            vehicle: ride.vehicleType,
            price: ride.pricePerSeat,
            passengersCount: bookedSeats,
            estimatedRevenue,
            rawStatus: ride.status,
            status: statusLabel,
            notes: ride.notes,
            cancellationReason: ride.cancellationReason || '',
            manifest: ride.manifest || [],
          };
        });
        setAllRides(mappedRides);

        const derivedActivities = mappedRides.slice(0, 5).map((r) => ({
          id: r.id,
          text:
            r.rawStatus === 'completed'
              ? `Completed ${r.pickup} → ${r.dropoff} (${r.bookedSeats} seat(s) booked)`
              : r.rawStatus === 'cancelled'
                ? `Cancelled ${r.pickup} → ${r.dropoff}`
                : r.rawStatus === 'in_progress'
                  ? `Trip in progress: ${r.pickup} → ${r.dropoff}`
                  : `Published ${r.pickup} → ${r.dropoff} (${r.seats} seats open)`,
          time: `${r.date} · ${r.time}`,
          type: r.rawStatus,
        }));
        setActivities(derivedActivities);
      }

      if (manifestRes.success && Array.isArray(manifestRes.manifest)) {
        setManifestEntries(manifestRes.manifest);
      }
    } catch (err) {
      console.error('Error fetching driver rides or manifest:', err);
    }
  };

  const refreshData = async () => {
    await Promise.all([fetchDashboardStats(), fetchRidesAndManifest()]);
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

  const activeRides = allRides.filter(
    (r) => r.rawStatus === 'active' || r.rawStatus === 'in_progress'
  );

  const historyList = allRides
    .filter((r) => r.rawStatus === 'completed' || r.rawStatus === 'cancelled')
    .map((r) => ({
      id: r.id,
      pickup: r.pickup,
      dropoff: r.dropoff,
      vehicle: r.vehicle,
      seats: r.seats,
      totalSeats: (r.bookedSeats || 0) + (r.seats || 0),
      price: r.price,
      notes: r.notes,
      route: `${r.pickup} → ${r.dropoff}`,
      date: `${r.date} (${r.time})`,
      passengers: r.bookedSeats || 0,
      earned: r.rawStatus === 'completed' ? Math.round((r.estimatedRevenue || 0) * 0.9) : 0,
      grossFare: r.estimatedRevenue || 0,
      status: r.status,
      cancellationReason: r.cancellationReason,
    }));

  const handleDuplicateRide = (ride) => {
    const prefillSeats = ride.totalSeats || (ride.bookedSeats || 0) + (ride.seats || 0) || 3;
    setPickup(ride.pickup || '');
    setDropoff(ride.dropoff || '');
    setVehicle(ride.vehicle || 'Sedan');
    setSeats(String(Math.min(8, Math.max(1, prefillSeats))));
    setPrice(String(ride.price || 50));
    setNotes(ride.notes || '');
    setDate('');
    setTime('');
    setFormStatus('');
    setIsDuplicateDraft(true);
    setDraftConfirmed(false);
    setActiveTab('createRide');
    toast.info('Draft prefilled. Enter a future departure date & time and confirm seats & fare.');
  };

  const handleCreateRide = async (e) => {
    e.preventDefault();
    if (!pickup.trim() || !dropoff.trim() || !date || !time) {
      toast.error('Please fill out all required route parameters.');
      return;
    }

    const departureDt = new Date(`${date}T${time}`);
    if (Number.isNaN(departureDt.getTime()) || departureDt <= new Date()) {
      toast.error('Departure date and time must be in the future.');
      return;
    }

    if (isDuplicateDraft && !draftConfirmed) {
      toast.error('Please confirm the seats and price for this duplicated draft.');
      return;
    }

    setFormStatus('Publishing ride pool...');
    try {
      const data = await rideService.createRide({
        pickupLocation: pickup,
        dropLocation: dropoff,
        departureDate: date,
        departureTime: time,
        departureAt: departureDt.toISOString(),
        timezoneOffsetMinutes: new Date().getTimezoneOffset(),
        availableSeats: parseInt(seats, 10),
        pricePerSeat: parseInt(price, 10),
        vehicleType: vehicle,
        notes,
      });

      if (data.success) {
        toast.success(`Ride pool published: ${pickup} → ${dropoff}`);
        setPickup('');
        setDropoff('');
        setDate('');
        setTime('');
        setSeats('3');
        setPrice('50');
        setNotes('');
        setIsDuplicateDraft(false);
        setDraftConfirmed(true);
        setFormStatus('Ride pool created and active for instant booking.');
        await refreshData();
        setTimeout(() => setFormStatus(''), 4000);
      }
    } catch (err) {
      toast.error(err.message || 'Failed to create ride pool');
      setFormStatus('');
    }
  };

  const handleStartRide = async (rideId) => {
    try {
      const res = await rideService.startRide(rideId);
      if (res.success) {
        toast.success('Trip started! Passengers have been notified.');
        await refreshData();
      }
    } catch (err) {
      toast.error(err.message || 'Failed to start trip');
    }
  };

  const handleCompleteRide = async (rideId) => {
    try {
      const res = await rideService.completeRide(rideId);
      if (res.success) {
        toast.success('Trip completed! Confirmed bookings marked as completed.');
        await refreshData();
      }
    } catch (err) {
      toast.error(err.message || 'Failed to complete trip');
    }
  };

  const handleCancelRide = async (rideId, reason) => {
    const cleanReason = String(reason || '').trim();
    if (cleanReason.length < 3) {
      toast.error('Please enter a cancellation reason (at least 3 characters).');
      return false;
    }
    try {
      const data = await rideService.cancelRide(rideId, cleanReason);
      if (data.success) {
        toast.info('Ride cancelled and affected passengers notified.');
        await refreshData();
        return true;
      }
    } catch (err) {
      toast.error(err.message || 'Failed to cancel ride');
    }
    return false;
  };

  const handleRemovePassenger = async (rideId, passengerId, passengerName, reason) => {
    try {
      const data = await rideService.removePassenger(
        rideId,
        passengerId,
        reason || 'Removed from manifest by driver'
      );
      if (data.success) {
        toast.info(`Removed ${passengerName} from manifest and restored seats.`);
        await refreshData();
        return true;
      }
    } catch (err) {
      toast.error(err.message || 'Failed to remove passenger');
    }
    return false;
  };

  const maxEarnings = Math.max(...weeklyEarnings.map((d) => d.amount), 1);

  return (
    <div className="space-y-6">
      {activeTab === 'dashboard' && (
        <DriverOverview
          stats={stats}
          manifestEntries={manifestEntries}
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
          isDuplicateDraft={isDuplicateDraft}
          draftConfirmed={draftConfirmed}
          setDraftConfirmed={setDraftConfirmed}
          handleCreateRide={handleCreateRide}
        />
      )}

      {activeTab === 'activeRides' && (
        <ActiveRides
          activeRides={activeRides}
          handleStartRide={handleStartRide}
          handleCompleteRide={handleCompleteRide}
          handleCancelRide={handleCancelRide}
          handleDuplicateRide={handleDuplicateRide}
        />
      )}

      {activeTab === 'requests' && (
        <RideRequests
          manifestEntries={manifestEntries}
          handleRemovePassenger={handleRemovePassenger}
        />
      )}

      {activeTab === 'earnings' && (
        <Earnings
          stats={stats}
          earningsSummary={earningsSummary}
          weeklyEarnings={weeklyEarnings}
          maxEarnings={maxEarnings}
        />
      )}

      {activeTab === 'history' && (
        <RideHistory historyList={historyList} handleDuplicateRide={handleDuplicateRide} />
      )}
    </div>
  );
}

export default DriverDashboard;
