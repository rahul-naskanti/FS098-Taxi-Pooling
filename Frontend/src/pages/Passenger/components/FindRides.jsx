import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Bookmark,
  ChevronDown,
  ChevronUp,
  MapPin,
  RefreshCw,
  Star,
  Trash2,
  Users,
  Clock,
  Search,
  ArrowLeftRight,
  Bell,
  Share2,
  CheckCircle2,
  Zap,
  Wind,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Slider } from '@/components/ui/slider';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { rideService } from '@/services/rideService';

const HYDERABAD_HUBS = [
  'Ameerpet',
  'Kukatpally',
  'Madhapur',
  'Hitech City',
  'Gachibowli',
  'Secunderabad',
  'Kondapur',
  'Jubilee Hills',
  'Banjara Hills',
  'Begumpet',
];

function FindRides({
  onBookingSuccess,
  initialPickup = '',
  initialDropoff = '',
  defaultShowSavedRoutes = false,
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryPickup = searchParams.get('pickup') || initialPickup;
  const queryDrop = searchParams.get('drop') || initialDropoff;
  const shouldExpandSaved = defaultShowSavedRoutes || searchParams.get('saved') === '1';

  const [pickup, setPickup] = useState(queryPickup);
  const [drop, setDrop] = useState(queryDrop);
  const [date, setDate] = useState('');
  const [passengers, setPassengers] = useState(1);
  const [showSavedRoutes, setShowSavedRoutes] = useState(shouldExpandSaved);

  const [pickupSuggestions, setPickupSuggestions] = useState([]);
  const [dropSuggestions, setDropSuggestions] = useState([]);
  const [showPickupList, setShowPickupList] = useState(false);
  const [showDropList, setShowDropList] = useState(false);

  const pickupRef = useRef(null);
  const dropRef = useRef(null);
  const skipNextQueryInitRef = useRef(false);

  const [rides, setRides] = useState([]);
  const [savedRides, setSavedRides] = useState([]);
  const [savedRideIds, setSavedRideIds] = useState([]);
  const [recentSearches, setRecentSearches] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [isLoadingSaved, setIsLoadingSaved] = useState(true);
  const [savedError, setSavedError] = useState('');
  const [isAlertActive, setIsAlertActive] = useState(false);

  // Filter states
  const [maxPrice, setMaxPrice] = useState(1000);
  const [selectedTimes, setSelectedTimes] = useState([]);
  const [selectedVehicles, setSelectedVehicles] = useState([]);
  const [minRating, setMinRating] = useState(0);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [instantOnly, setInstantOnly] = useState(false);
  const [femaleFriendlyOnly, setFemaleFriendlyOnly] = useState(false);
  const [acFilter, setAcFilter] = useState('all');

  // Dialog states
  const [selectedRide, setSelectedRide] = useState(null);
  const [bookingRide, setBookingRide] = useState(null);
  const [bookedCount, setBookedCount] = useState(1);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [bookingSuccess, setBookingSuccess] = useState(false);
  const [bookingDetails, setBookingDetails] = useState(null);
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [isBookingInProgress, setIsBookingInProgress] = useState(false);

  const nowLocal = new Date();
  const todayStr = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(nowLocal.getDate()).padStart(2, '0')}`;

  useEffect(() => {
    if (queryPickup) setPickup(queryPickup);
    if (queryDrop) setDrop(queryDrop);
  }, [queryPickup, queryDrop]);

  useEffect(() => {
    if (defaultShowSavedRoutes || searchParams.get('saved') === '1') {
      setShowSavedRoutes(true);
    }
  }, [defaultShowSavedRoutes, searchParams]);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (pickupRef.current && !pickupRef.current.contains(e.target)) {
        setShowPickupList(false);
      }
      if (dropRef.current && !dropRef.current.contains(e.target)) {
        setShowDropList(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const fetchSavedRoutesList = async () => {
    setIsLoadingSaved(true);
    setSavedError('');
    try {
      const savedRes = await rideService.getSavedRides();
      if (savedRes.success && Array.isArray(savedRes.savedRides)) {
        setSavedRides(savedRes.savedRides);
        setSavedRideIds(savedRes.savedRides.map((r) => r._id));
      } else {
        setSavedError(savedRes.message || 'Could not load saved routes.');
      }
    } catch (err) {
      setSavedError(err.message || 'Could not load saved routes.');
    } finally {
      setIsLoadingSaved(false);
    }
  };

  useEffect(() => {
    if (skipNextQueryInitRef.current) {
      skipNextQueryInitRef.current = false;
      return;
    }
    const initData = async () => {
      setIsLoading(true);
      setSearchError('');
      setIsLoadingSaved(true);
      setSavedError('');
      const [savedResult, recentResult, searchResult] = await Promise.allSettled([
        rideService.getSavedRides(),
        rideService.getRecentSearches(),
        rideService.searchRides({ pickup: queryPickup, drop: queryDrop, passengers: 1 }),
      ]);

      if (savedResult.status === 'fulfilled' && savedResult.value?.success) {
        const list = savedResult.value.savedRides || [];
        setSavedRides(list);
        setSavedRideIds(list.map((r) => r._id));
      } else {
        setSavedError(
          (savedResult.status === 'rejected' ? savedResult.reason?.message : savedResult.value?.message) ||
            'Could not load saved routes.'
        );
      }
      setIsLoadingSaved(false);

      if (recentResult.status === 'fulfilled' && recentResult.value?.success) {
        setRecentSearches(recentResult.value.recentSearches || []);
      }

      if (searchResult.status === 'fulfilled' && searchResult.value?.success) {
        setRides(searchResult.value.rides || []);
      } else {
        setSearchError(
          (searchResult.status === 'rejected'
            ? searchResult.reason?.message
            : searchResult.value?.message) || 'Failed to load matching rides.'
        );
      }
      setIsLoading(false);
    };
    initData();
  }, [queryPickup, queryDrop]);

  const handlePickupChange = (val) => {
    setPickup(val);
    if (!val.trim()) {
      setPickupSuggestions([]);
    } else {
      setPickupSuggestions(
        HYDERABAD_HUBS.filter(
          (h) => h.toLowerCase().includes(val.toLowerCase()) && h.toLowerCase() !== val.toLowerCase()
        )
      );
    }
  };

  const handleDropChange = (val) => {
    setDrop(val);
    if (!val.trim()) {
      setDropSuggestions([]);
    } else {
      setDropSuggestions(
        HYDERABAD_HUBS.filter(
          (h) => h.toLowerCase().includes(val.toLowerCase()) && h.toLowerCase() !== val.toLowerCase()
        )
      );
    }
  };

  const handleSwap = () => {
    setPickup(drop);
    setDrop(pickup);
  };

  const handleSearch = async (e, overrideParams) => {
    if (e) e.preventDefault();
    const params = overrideParams || { pickup, drop, date, passengers };
    setIsLoading(true);
    setSearchError('');
    try {
      const res = await rideService.searchRides(params);
      if (res.success) {
        setRides(res.rides || []);
        const recentRes = await rideService.getRecentSearches();
        if (recentRes.success) {
          setRecentSearches(recentRes.recentSearches || []);
        }
      } else {
        setSearchError(res.message || 'Search request failed.');
      }
    } catch (err) {
      setSearchError(err.message || 'Search request failed');
      toast.error(err.message || 'Search request failed');
    } finally {
      setIsLoading(false);
    }
  };

  const handleApplySavedRoute = (route) => {
    const nextPickup = route.pickupLocation || route.pickup || '';
    const nextDrop = route.dropLocation || route.dropoff || '';
    setPickup(nextPickup);
    setDrop(nextDrop);
    if (nextPickup !== queryPickup || nextDrop !== queryDrop) {
      skipNextQueryInitRef.current = true;
    }
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (nextPickup) next.set('pickup', nextPickup);
        else next.delete('pickup');
        if (nextDrop) next.set('drop', nextDrop);
        else next.delete('drop');
        return next;
      },
      { replace: false }
    );
    handleSearch(null, { pickup: nextPickup, drop: nextDrop, date, passengers });
  };

  const handleToggleSave = async (rideId) => {
    try {
      const res = await rideService.saveRide(rideId);
      if (res.success) {
        if (res.isSaved) {
          setSavedRideIds((prev) => (prev.includes(rideId) ? prev : [...prev, rideId]));
          toast.success('Ride saved to Saved Routes');
        } else {
          setSavedRideIds((prev) => prev.filter((id) => id !== rideId));
          setSavedRides((prev) => prev.filter((r) => r._id !== rideId));
          toast.info('Removed from Saved Routes');
        }
        await fetchSavedRoutesList();
        if (onBookingSuccess) {
          onBookingSuccess();
        }
      }
    } catch (err) {
      toast.error('Failed to update saved routes');
    }
  };

  const handleOpenBooking = (ride) => {
    const avail = ride.availableSeats ?? ride.remainingSeats ?? 1;
    const generatedKey =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `bk_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    setBookingRide(ride);
    setBookedCount(Math.min(passengers, avail));
    setTermsAccepted(false);
    setBookingSuccess(false);
    setBookingDetails(null);
    setIdempotencyKey(generatedKey);
  };

  const handleConfirmBooking = async () => {
    if (!termsAccepted) {
      toast.error('Please accept the booking terms & conditions');
      return;
    }
    setIsBookingInProgress(true);
    try {
      const res = await rideService.bookRide(
        {
          rideId: bookingRide._id || bookingRide.id,
          seatsBooked: bookedCount,
        },
        idempotencyKey
      );

      if (res.success) {
        setBookingDetails(res.booking);
        setBookingSuccess(true);
        const seatsDelta = res.booking?.seatsBooked || bookedCount;
        setRides((prev) =>
          prev.map((r) =>
            r._id === bookingRide._id
              ? {
                  ...r,
                  availableSeats: Math.max(0, (r.availableSeats ?? 0) - seatsDelta),
                  remainingSeats: Math.max(0, (r.remainingSeats ?? r.availableSeats ?? 0) - seatsDelta),
                }
              : r
          )
        );
        toast.success('Instant booking confirmed!');
        if (onBookingSuccess) {
          onBookingSuccess();
        }
      }
    } catch (err) {
      toast.error(err.message || 'Failed to complete booking');
    } finally {
      setIsBookingInProgress(false);
    }
  };

  const handleShareRide = (ride) => {
    const url = `${window.location.origin}/passenger/find-rides?pickup=${encodeURIComponent(
      ride.pickupLocation || ''
    )}&drop=${encodeURIComponent(ride.dropLocation || '')}`;
    navigator.clipboard?.writeText(url);
    toast.success('Ride search link copied to clipboard!');
  };

  const toggleFilter = (val, state, setState) => {
    if (state.includes(val)) {
      setState(state.filter((item) => item !== val));
    } else {
      setState([...state, val]);
    }
  };

  const resetFilters = () => {
    setMaxPrice(1000);
    setSelectedTimes([]);
    setSelectedVehicles([]);
    setMinRating(0);
    setVerifiedOnly(false);
    setInstantOnly(false);
    setFemaleFriendlyOnly(false);
    setAcFilter('all');
  };

  const finalFilteredRides = rides.filter((ride) => {
    const fare = ride.pricePerSeat ?? ride.farePerSeat ?? 0;
    if (fare > maxPrice) return false;
    if (selectedVehicles.length > 0 && !selectedVehicles.includes(ride.vehicleType)) return false;
    const realRating = ride.driver?.averageRating ?? ride.driverRating ?? 0;
    if (minRating > 0 && realRating < minRating) return false;
    if (verifiedOnly && !(ride.isVerifiedDriver || ride.driver?.isVerified)) return false;
    if (instantOnly && !ride.instantBooking) return false;
    if (femaleFriendlyOnly && !ride.femaleFriendly) return false;
    if (acFilter === 'ac' && !ride.acService) return false;
    if (acFilter === 'non-ac' && ride.acService) return false;

    if (selectedTimes.length > 0) {
      const timeToMinutes = (timeStr) => {
        if (!timeStr) return 0;
        const clean = timeStr.trim().toUpperCase();
        const match = clean.match(/^(\d+):(\d+)\s*(AM|PM)?$/);
        if (!match) return 0;
        let hours = parseInt(match[1], 10);
        const minutes = parseInt(match[2], 10);
        const meridian = match[3];
        if (meridian === 'PM' && hours < 12) hours += 12;
        if (meridian === 'AM' && hours === 12) hours = 0;
        return hours * 60 + minutes;
      };
      const minutes = timeToMinutes(ride.departureTime);
      const inSelected = selectedTimes.some((range) => {
        if (range === 'morning') return minutes >= 360 && minutes < 720;
        if (range === 'afternoon') return minutes >= 720 && minutes < 1080;
        if (range === 'evening') return minutes >= 1080 && minutes < 1440;
        if (range === 'night') return minutes >= 0 && minutes < 360;
        return false;
      });
      if (!inSelected) return false;
    }

    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Find Rides</h2>
          <p className="text-sm text-muted-foreground">
            Discover shared carpools and daily commutes along your route.
          </p>
        </div>
        <Button
          type="button"
          variant={isAlertActive ? 'secondary' : 'outline'}
          size="sm"
          onClick={() => {
            const next = !isAlertActive;
            setIsAlertActive(next);
            toast.info(
              next
                ? 'Ride Alerts activated! You will be notified on matching routes.'
                : 'Ride Alerts deactivated.'
            );
          }}
        >
          <Bell className="mr-1.5 h-4 w-4" />
          {isAlertActive ? 'Alerts On' : 'Create Ride Alert'}
        </Button>
      </div>

      {/* Top Search Bar */}
      <Card className="relative z-20">
        <CardContent className="space-y-4 p-5">
          <form onSubmit={handleSearch} className="grid gap-3 md:grid-cols-12">
            <div ref={pickupRef} className="relative md:col-span-3">
              <Input
                value={pickup}
                onChange={(e) => handlePickupChange(e.target.value)}
                onFocus={() => setShowPickupList(true)}
                placeholder="Leaving from..."
              />
              {showPickupList && pickupSuggestions.length > 0 && (
                <div className="absolute left-0 right-0 z-30 mt-1 max-h-48 overflow-y-auto rounded-md border bg-popover p-1 shadow-md">
                  {pickupSuggestions.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        setPickup(s);
                        setPickupSuggestions([]);
                        setShowPickupList(false);
                      }}
                      className="w-full cursor-pointer rounded-sm px-3 py-1.5 text-left text-sm hover:bg-accent"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-center md:col-span-1">
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={handleSwap}
                title="Swap locations"
                aria-label="Swap locations"
              >
                <ArrowLeftRight className="h-4 w-4" />
              </Button>
            </div>

            <div ref={dropRef} className="relative md:col-span-3">
              <Input
                value={drop}
                onChange={(e) => handleDropChange(e.target.value)}
                onFocus={() => setShowDropList(true)}
                placeholder="Going to..."
              />
              {showDropList && dropSuggestions.length > 0 && (
                <div className="absolute left-0 right-0 z-30 mt-1 max-h-48 overflow-y-auto rounded-md border bg-popover p-1 shadow-md">
                  {dropSuggestions.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        setDrop(s);
                        setDropSuggestions([]);
                        setShowDropList(false);
                      }}
                      className="w-full cursor-pointer rounded-sm px-3 py-1.5 text-left text-sm hover:bg-accent"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="md:col-span-2">
              <Input
                type="date"
                value={date}
                min={todayStr}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>

            <div className="md:col-span-2">
              <Select
                value={String(passengers)}
                onValueChange={(v) => setPassengers(Number(v))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      {n} Passenger{n > 1 ? 's' : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="md:col-span-1">
              <Button type="submit" className="w-full">
                <Search className="h-4 w-4 md:mr-0 lg:mr-1.5" />
                <span className="md:hidden lg:inline">Search</span>
              </Button>
            </div>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant={showSavedRoutes ? 'secondary' : 'outline'}
                onClick={() => setShowSavedRoutes((prev) => !prev)}
                aria-expanded={showSavedRoutes}
              >
                <Bookmark className="mr-1.5 h-3.5 w-3.5" />
                Saved Routes ({savedRides.length})
                {showSavedRoutes ? (
                  <ChevronUp className="ml-1.5 h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="ml-1.5 h-3.5 w-3.5" />
                )}
              </Button>
            </div>

            {recentSearches.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-muted-foreground">Recent:</span>
                {recentSearches.map((s, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setPickup(s.pickup);
                      setDrop(s.dropoff);
                      setDate(s.date || '');
                      setPassengers(s.passengers || 1);
                    }}
                    className="cursor-pointer rounded-full border bg-muted/50 px-2.5 py-1 transition-colors hover:bg-accent"
                  >
                    {s.pickup || 'Any'} → {s.dropoff || 'Any'}
                  </button>
                ))}
              </div>
            )}
          </div>

          {showSavedRoutes && (
            <div className="space-y-3 rounded-lg border bg-muted/30 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold">Saved Routes</h3>
                  <p className="text-xs text-muted-foreground">
                    Select a route to prefill pickup &amp; drop-off and run a search, or remove old shortcuts.
                  </p>
                </div>
              </div>

              {isLoadingSaved && savedRides.length === 0 ? (
                <p className="text-xs text-muted-foreground">Loading saved routes...</p>
              ) : savedError ? (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
                    <span>{savedError}</span>
                    <Button size="sm" variant="outline" onClick={fetchSavedRoutesList}>
                      <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                      Retry
                    </Button>
                  </AlertDescription>
                </Alert>
              ) : savedRides.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No saved routes yet. Bookmark any ride pool below to keep shortcuts here.
                </p>
              ) : (
                <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {savedRides.map((route) => (
                    <div
                      key={route._id}
                      className="flex items-start justify-between gap-2 rounded-lg border bg-card p-3"
                    >
                      <button
                        type="button"
                        onClick={() => handleApplySavedRoute(route)}
                        className="min-w-0 flex-1 cursor-pointer space-y-1 text-left"
                      >
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium hover:underline">
                            {route.pickupLocation} → {route.dropLocation}
                          </span>
                          <Badge variant={route.status === 'active' ? 'secondary' : 'outline'}>
                            {route.status === 'active' ? 'Active' : route.status || 'Saved'}
                          </Badge>
                        </div>
                        <p className="flex items-center gap-1 text-xs text-muted-foreground">
                          <MapPin className="h-3 w-3 shrink-0 text-teal" />
                          <span>Prefill &amp; search</span>
                        </p>
                      </button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
                        onClick={() => handleToggleSave(route._id)}
                        aria-label={`Remove saved route ${route.pickupLocation} to ${route.dropLocation}`}
                        title="Remove saved route"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Filters + Results */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="h-fit lg:col-span-3">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Filters</CardTitle>
            <button
              type="button"
              onClick={resetFilters}
              className="cursor-pointer text-xs font-medium text-teal hover:underline"
            >
              Reset
            </button>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-medium">
                <span>Max Fare / Seat</span>
                <span>₹{maxPrice}</span>
              </div>
              <Slider
                value={[maxPrice]}
                onValueChange={(v) => setMaxPrice(v[0] ?? 1000)}
                min={50}
                max={1500}
                step={50}
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs">Departure Time</Label>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { id: 'morning', label: 'Morning' },
                  { id: 'afternoon', label: 'Afternoon' },
                  { id: 'evening', label: 'Evening' },
                  { id: 'night', label: 'Night' },
                ].map((t) => (
                  <Button
                    key={t.id}
                    type="button"
                    size="sm"
                    variant={selectedTimes.includes(t.id) ? 'default' : 'outline'}
                    onClick={() => toggleFilter(t.id, selectedTimes, setSelectedTimes)}
                    className="h-7 text-xs"
                  >
                    {t.label}
                  </Button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-xs">Vehicle Class</Label>
              <div className="space-y-2">
                {['Hatchback', 'Sedan', 'SUV'].map((v) => (
                  <label key={v} className="flex cursor-pointer items-center gap-2 text-sm">
                    <Checkbox
                      checked={selectedVehicles.includes(v)}
                      onCheckedChange={() => toggleFilter(v, selectedVehicles, setSelectedVehicles)}
                    />
                    <span>{v}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-xs">Min Driver Rating</Label>
              <div className="grid grid-cols-4 gap-1">
                {[0, 3, 4, 4.5].map((r) => (
                  <Button
                    key={r}
                    type="button"
                    size="sm"
                    variant={minRating === r ? 'default' : 'outline'}
                    onClick={() => setMinRating(r)}
                    className="h-7 px-1 text-xs"
                  >
                    {r === 0 ? 'Any' : `${r}★+`}
                  </Button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-xs">Air Conditioning</Label>
              <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1 text-xs font-medium">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'ac', label: 'AC' },
                  { id: 'non-ac', label: 'Non-AC' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAcFilter(opt.id)}
                    className={`cursor-pointer rounded-md py-1 transition-colors ${
                      acFilter === opt.id ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 border-t pt-3">
              <label className="flex cursor-pointer items-center gap-2 text-xs">
                <Checkbox checked={verifiedOnly} onCheckedChange={(c) => setVerifiedOnly(Boolean(c))} />
                <span>Verified Drivers Only</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-xs">
                <Checkbox checked={instantOnly} onCheckedChange={(c) => setInstantOnly(Boolean(c))} />
                <span>Instant Booking Only</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-xs">
                <Checkbox
                  checked={femaleFriendlyOnly}
                  onCheckedChange={(c) => setFemaleFriendlyOnly(Boolean(c))}
                />
                <span>Female-Friendly Only</span>
              </label>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4 lg:col-span-9">
          {searchError && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
                <span>{searchError}</span>
                <Button size="sm" variant="outline" onClick={() => handleSearch()}>
                  <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                  Retry
                </Button>
              </AlertDescription>
            </Alert>
          )}
          {isLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((n) => (
                <Card key={n}>
                  <CardContent className="space-y-3 p-5">
                    <div className="h-5 w-1/3 animate-pulse rounded bg-muted" />
                    <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
                    <div className="h-8 w-full animate-pulse rounded bg-muted" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : finalFilteredRides.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center gap-3 p-10 text-center">
                <p className="text-sm text-muted-foreground">
                  No matching ride pools found. Try broadening your search or filters.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setPickup('');
                    setDrop('');
                    setDate('');
                    setPassengers(1);
                    resetFilters();
                    handleSearch(null, { passengers: 1 });
                  }}
                >
                  Clear Search & Filters
                </Button>
              </CardContent>
            </Card>
          ) : (
            finalFilteredRides.map((ride) => {
              const rideId = ride._id || ride.id;
              const fare = ride.pricePerSeat ?? ride.farePerSeat ?? 0;
              const seatsLeft = Number(ride.availableSeats ?? ride.remainingSeats ?? 0);
              const isSaved = savedRideIds.includes(rideId);
              const driverName = ride.driver ? ride.driver.fullName : 'Verified Driver';
              const avgRating = ride.driver?.averageRating ?? ride.driverRating;
              const reviewCount = ride.driver?.reviewCount || 0;

              return (
                <Card key={rideId}>
                  <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">
                          {ride.pickupLocation} → {ride.dropLocation}
                        </span>
                        {ride.vehicleType && <Badge variant="secondary">{ride.vehicleType}</Badge>}
                        {(ride.isVerifiedDriver || ride.driver?.isVerified) && (
                          <Badge variant="outline" className="gap-1 text-teal border-teal/40">
                            <CheckCircle2 className="h-3 w-3" /> Verified
                          </Badge>
                        )}
                        {ride.acService && (
                          <Badge variant="outline" className="gap-1">
                            <Wind className="h-3 w-3" /> AC
                          </Badge>
                        )}
                        <Badge variant="outline" className="gap-1">
                          <Zap className="h-3 w-3 text-primary" /> Instant Confirmation
                        </Badge>
                      </div>

                      <p className="text-sm text-muted-foreground">
                        {driverName} ·{' '}
                        {typeof avgRating === 'number' && reviewCount > 0 ? (
                          <>
                            <Star className="inline h-3.5 w-3.5 fill-primary text-primary" />{' '}
                            {avgRating.toFixed(1)} ({reviewCount})
                          </>
                        ) : (
                          <span>New driver (unrated)</span>
                        )}
                        {ride.driver?.vehicleName ? ` · ${ride.driver.vehicleName}` : ''}
                      </p>

                      <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {ride.departureDate} at {ride.departureTime}
                        </span>
                        <span className="flex items-center gap-1">
                          <Users className="h-3.5 w-3.5" />
                          {seatsLeft} {seatsLeft === 1 ? 'seat' : 'seats'} available
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="mr-2 text-right">
                        <p className="text-xl font-bold">₹{fare}</p>
                        <p className="text-xs text-muted-foreground">per seat</p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleToggleSave(rideId)}
                        aria-label="Bookmark ride"
                        title="Save Ride"
                      >
                        <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-primary text-primary' : ''}`} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleShareRide(ride)}
                        aria-label="Share ride"
                        title="Share Ride"
                      >
                        <Share2 className="h-4 w-4" />
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => setSelectedRide(ride)}>
                        Details
                      </Button>
                      <Button
                        size="sm"
                        disabled={seatsLeft <= 0}
                        onClick={() => handleOpenBooking(ride)}
                      >
                        {seatsLeft <= 0 ? 'Full' : 'Book Seat'}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      </div>

      {/* Ride Details Dialog */}
      <Dialog open={!!selectedRide} onOpenChange={(o) => !o && setSelectedRide(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {selectedRide?.pickupLocation} → {selectedRide?.dropLocation}
            </DialogTitle>
            <DialogDescription>
              {selectedRide?.driver?.fullName || 'Verified Driver'} ·{' '}
              {selectedRide?.driver?.vehicleName || selectedRide?.vehicleType}{' '}
              {selectedRide?.driver?.vehicleNumber ? `(${selectedRide.driver.vehicleNumber})` : ''}
            </DialogDescription>
          </DialogHeader>
          {selectedRide && (
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/40 p-3">
                <div>
                  <p className="text-xs text-muted-foreground">Departure</p>
                  <p className="font-medium">
                    {selectedRide.departureDate} at {selectedRide.departureTime}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Seats & AC</p>
                  <p className="font-medium">
                    {selectedRide.remainingSeats ?? selectedRide.availableSeats} left ·{' '}
                    {selectedRide.acService ? 'AC' : 'Non-AC'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Distance & ETA</p>
                  <p className="font-medium">
                    {selectedRide.rideDistance || 15} km · {selectedRide.rideDuration || 0.6} hrs
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Fare</p>
                  <p className="font-medium">
                    ₹{selectedRide.farePerSeat || selectedRide.pricePerSeat} per seat
                  </p>
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-muted-foreground">Driver Notes</p>
                <p className="mt-1">
                  {selectedRide.notes || 'Please be on time at the designated pickup location.'}
                </p>
              </div>

              <div className="flex items-start gap-2 rounded-lg border bg-accent/50 p-3 text-xs text-muted-foreground">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal" />
                <span>
                  Driver contact details are unlocked immediately after confirming your seat reservation.
                </span>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedRide(null)}>
              Close
            </Button>
            {selectedRide && (
              <Button
                disabled={(selectedRide.remainingSeats ?? selectedRide.availableSeats) <= 0}
                onClick={() => {
                  const r = selectedRide;
                  setSelectedRide(null);
                  handleOpenBooking(r);
                }}
              >
                Book This Ride
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Seat Booking Dialog */}
      <Dialog
        open={!!bookingRide}
        onOpenChange={(o) => {
          if (!o) {
            setBookingRide(null);
            setBookingSuccess(false);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {bookingSuccess ? 'Booking Confirmed!' : 'Confirm Seat Booking'}
            </DialogTitle>
            <DialogDescription>
              {bookingRide?.pickupLocation} → {bookingRide?.dropLocation}
            </DialogDescription>
          </DialogHeader>

          {bookingRide && bookingSuccess ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3 rounded-lg border border-success/40 bg-success/10 p-4">
                <CheckCircle2 className="h-6 w-6 shrink-0 text-success" />
                  <div className="text-sm">
                    <p className="font-semibold">Your seat is reserved!</p>
                    <p className="text-xs text-muted-foreground">
                      Ticket Ref:{' '}
                      <span className="font-mono font-semibold text-foreground">
                        {bookingDetails?.bookingReference || bookingDetails?._id || 'CONFIRMED'}
                      </span>
                    </p>
                  </div>
                </div>
                <div className="space-y-1.5 rounded-lg border bg-muted/40 p-3 text-sm">
                  <p>
                    <strong>Seats Booked:</strong> {bookingDetails?.seatsBooked || bookedCount}
                  </p>
                  <p>
                    <strong>Estimated Total Fare:</strong> ₹
                    {bookingDetails?.totalFare ??
                      (bookingRide.pricePerSeat ?? bookingRide.farePerSeat ?? 0) * bookedCount}
                  </p>
                  <p>
                    <strong>Status:</strong> Confirmed (Pay on ride / pending gateway)
                  </p>
                  <p>
                    <strong>Departure:</strong> {bookingRide.departureDate} at {bookingRide.departureTime}
                  </p>
                  <p className="text-xs text-muted-foreground pt-1">
                    Open My Bookings to view the driver&apos;s contact details and full ticket.
                  </p>
                </div>
              <DialogFooter>
                <Button
                  onClick={() => {
                    setBookingRide(null);
                    setBookingSuccess(false);
                  }}
                >
                  Done
                </Button>
              </DialogFooter>
            </div>
          ) : (
            bookingRide && (
              <>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>
                      Number of Seats (max{' '}
                      {bookingRide.remainingSeats ?? bookingRide.availableSeats})
                    </Label>
                    <div className="flex flex-wrap gap-2">
                      {[1, 2, 3, 4, 5, 6].map((n) => {
                        const avail =
                          bookingRide.remainingSeats ?? bookingRide.availableSeats;
                        const disabled = n > avail;
                        return (
                          <Button
                            key={n}
                            type="button"
                            size="sm"
                            variant={bookedCount === n ? 'default' : 'outline'}
                            disabled={disabled}
                            onClick={() => setBookedCount(n)}
                            className="w-9"
                          >
                            {n}
                          </Button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1 rounded-lg border bg-muted/40 p-3 text-sm">
                    <div className="flex justify-between">
                      <span>Seat fare × {bookedCount}</span>
                      <span>
                        ₹{(bookingRide.farePerSeat || bookingRide.pricePerSeat) * bookedCount}
                      </span>
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>Platform fee</span>
                      <span>₹0</span>
                    </div>
                    <div className="flex justify-between border-t pt-1 font-bold">
                      <span>Total</span>
                      <span>
                        ₹{(bookingRide.farePerSeat || bookingRide.pricePerSeat) * bookedCount}
                      </span>
                    </div>
                  </div>

                  <label className="flex cursor-pointer items-start gap-2 text-xs text-muted-foreground">
                    <Checkbox
                      checked={termsAccepted}
                      onCheckedChange={(c) => setTermsAccepted(Boolean(c))}
                      className="mt-0.5"
                    />
                    <span>
                      I agree to the TaxiPool sharing guidelines, co-commuter code of conduct, and cancellation policy.
                    </span>
                  </label>
                </div>

                <DialogFooter>
                  <Button variant="outline" onClick={() => setBookingRide(null)}>
                    Cancel
                  </Button>
                  <Button onClick={handleConfirmBooking} disabled={isBookingInProgress}>
                    {isBookingInProgress ? 'Confirming...' : 'Confirm Booking'}
                  </Button>
                </DialogFooter>
              </>
            )
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default FindRides;
