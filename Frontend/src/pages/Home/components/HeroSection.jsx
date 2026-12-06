import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  MapPin,
  Navigation,
  Calendar,
  Clock,
  Car,
  Users,
  ArrowRight,
  CheckCircle2,
  Tag,
  Crosshair,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const AVAILABLE_CITIES = [
  'Bhopal, IN',
  'Hyderabad, IN',
  'Bangalore, IN',
  'Delhi NCR, IN',
  'Mumbai, IN',
];

function HeroSection() {
  const [city, setCity] = useState('Hyderabad, IN');
  const [pickup, setPickup] = useState('Hitec City Metro');
  const [dropoff, setDropoff] = useState('Financial District');
  const [timeMode, setTimeMode] = useState('now'); // 'now' | 'reserve'
  const [reserveDate, setReserveDate] = useState('');
  const [reserveTime, setReserveTime] = useState('08:30');
  const [showPrices, setShowPrices] = useState(true);
  const [selectedRide, setSelectedRide] = useState('hatchback');
  const [bookingSuccess, setBookingSuccess] = useState(false);
  const [isMatching, setIsMatching] = useState(false);

  const handleUseCurrentLocation = () => {
    setPickup(`Current Location (${city.split(',')[0]})`);
    setShowPrices(false);
  };

  const handleSeePrices = (e) => {
    e.preventDefault();
    if (!pickup.trim() || !dropoff.trim()) {
      toast.error('Please enter both pickup and drop-off locations to estimate fares.');
      return;
    }
    setShowPrices(true);
    setBookingSuccess(false);
  };

  const handleBookRide = () => {
    setIsMatching(true);
    setTimeout(() => {
      setIsMatching(false);
      setBookingSuccess(true);
    }, 900);
  };

  const getRouteMetrics = () => {
    const combinedLength = pickup.trim().length + dropoff.trim().length;
    const distance = Math.max(5, (combinedLength % 25) + 3.5);
    const duration = Math.round(distance * 2.2);
    return {
      distance: distance.toFixed(1),
      duration,
      rates: {
        solo: Math.round(distance * 18),
        hatchback: Math.round(distance * 6.5),
        sedan: Math.round(distance * 8.5),
        auto: Math.round(distance * 4.5),
      },
    };
  };

  const metrics = getRouteMetrics();

  const poolOptions = [
    { id: 'hatchback', name: 'Hatchback Pool', badge: 'Best Value', seats: '3 seats available', price: metrics.rates.hatchback },
    { id: 'sedan', name: 'Sedan Pool', badge: null, seats: '4 seats available', price: metrics.rates.sedan },
    { id: 'auto', name: 'Auto Pool', badge: null, seats: '2 seats available', price: metrics.rates.auto },
  ];

  return (
    <section id="home" className="mx-auto max-w-7xl px-4 pb-16 pt-28 lg:px-8 lg:pt-32">
      <div className="grid items-start gap-10 lg:grid-cols-12">
        {/* Left Column */}
        <div className="space-y-6 lg:col-span-7">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="px-3 py-1 text-xs font-semibold">
              Shared Urban Commutes
            </Badge>
            <span className="inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1 text-xs text-muted-foreground">
              <Tag className="h-3.5 w-3.5 text-primary" />
              Up to 50% off your first 5 TaxiPool rides
            </span>
          </div>

          <div className="space-y-3">
            <h1 className="text-4xl font-bold leading-tight tracking-tight text-foreground sm:text-5xl lg:text-6xl">
              Request a ride for now or later.
            </h1>
            <p className="max-w-xl text-base text-muted-foreground sm:text-lg">
              Match with verified drivers and office commuters heading your way. Fixed per-seat fares, predictable pickup times, and zero surge surprises.
            </p>
          </div>

          {/* Interactive Booking Preview Card */}
          <Card className="border-border/80 shadow-md">
            <CardContent className="space-y-4 p-5">
              <form onSubmit={handleSeePrices} className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <Select
                    value={city}
                    onValueChange={(val) => {
                      setCity(val);
                      setShowPrices(false);
                    }}
                  >
                    <SelectTrigger className="w-44">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {AVAILABLE_CITIES.map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <div className="inline-flex rounded-lg bg-muted p-1 text-xs font-medium">
                    <button
                      type="button"
                      onClick={() => {
                        setTimeMode('now');
                        setBookingSuccess(false);
                      }}
                      className={`cursor-pointer rounded-md px-3 py-1.5 transition-colors ${
                        timeMode === 'now' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground'
                      }`}
                    >
                      Pickup Now
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTimeMode('reserve');
                        setBookingSuccess(false);
                      }}
                      className={`cursor-pointer rounded-md px-3 py-1.5 transition-colors ${
                        timeMode === 'reserve' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground'
                      }`}
                    >
                      Reserve Later
                    </button>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="relative">
                    <MapPin className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-teal" />
                    <Input
                      value={pickup}
                      onChange={(e) => {
                        setPickup(e.target.value);
                        setBookingSuccess(false);
                      }}
                      placeholder="Enter pickup location"
                      className="pl-9 pr-9"
                    />
                    <button
                      type="button"
                      onClick={handleUseCurrentLocation}
                      title="Use current location"
                      className="absolute right-2.5 top-2 cursor-pointer rounded p-0.5 text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <Crosshair className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="relative">
                    <Navigation className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-primary" />
                    <Input
                      value={dropoff}
                      onChange={(e) => {
                        setDropoff(e.target.value);
                        setBookingSuccess(false);
                      }}
                      placeholder="Where to?"
                      className="pl-9"
                    />
                  </div>
                </div>

                {timeMode === 'reserve' && (
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-muted-foreground" />
                      <Input
                        type="date"
                        value={reserveDate}
                        onChange={(e) => setReserveDate(e.target.value)}
                        required={timeMode === 'reserve'}
                        className="w-40"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-muted-foreground" />
                      <Input
                        type="time"
                        value={reserveTime}
                        onChange={(e) => setReserveTime(e.target.value)}
                        required={timeMode === 'reserve'}
                        className="w-36"
                      />
                    </div>
                    <span className="text-xs text-muted-foreground">Scheduled departure</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3">
                  <Button type="submit">See Prices & Matches</Button>
                  <Button asChild variant="outline">
                    <Link to="/signup">
                      Create Free Account <ArrowRight className="ml-1.5 h-4 w-4" />
                    </Link>
                  </Button>
                </div>
              </form>

              {showPrices && pickup.trim() && dropoff.trim() && (
                <div className="space-y-3 rounded-lg border bg-muted/40 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs text-muted-foreground">
                        Estimated shared fare ({city} · {metrics.distance} km · ~{metrics.duration} mins)
                      </p>
                      <p className="text-2xl font-bold text-foreground">
                        ₹{metrics.rates[selectedRide]}{' '}
                        <span className="text-xs font-normal text-muted-foreground line-through">
                          ₹{metrics.rates.solo} solo cab
                        </span>
                      </p>
                    </div>
                    <Badge className="bg-teal text-teal-foreground">3 pool options ready</Badge>
                  </div>

                  <div className="space-y-2">
                    {poolOptions.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setSelectedRide(opt.id);
                          setBookingSuccess(false);
                        }}
                        className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-md border px-3 py-2.5 text-left text-sm transition-colors ${
                          selectedRide === opt.id
                            ? 'border-primary bg-accent/60'
                            : 'bg-card hover:bg-muted/50'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/15 text-primary">
                            <Car className="h-4 w-4" />
                          </span>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-foreground">{opt.name}</span>
                              {opt.badge && (
                                <Badge variant="secondary" className="text-[10px]">
                                  {opt.badge}
                                </Badge>
                              )}
                            </div>
                            <p className="flex items-center gap-1 text-xs text-muted-foreground">
                              <Users className="h-3 w-3" /> {opt.seats}
                            </p>
                          </div>
                        </div>
                        <span className="font-semibold text-foreground">₹{opt.price}</span>
                      </button>
                    ))}
                  </div>

                  {isMatching ? (
                    <div className="flex items-center justify-center gap-2 rounded-md border bg-card p-3 text-xs text-muted-foreground">
                      <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                      Searching for co-riders on your corridor...
                    </div>
                  ) : bookingSuccess ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-success/40 bg-success/10 p-3 text-xs">
                      <div className="flex items-center gap-2 text-foreground">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                        <span>
                          Matched on <strong>{pickup} → {dropoff}</strong> ({selectedRide} pool). Sign up to confirm your seat!
                        </span>
                      </div>
                      <Button asChild size="sm">
                        <Link to="/signup">Join Pool</Link>
                      </Button>
                    </div>
                  ) : (
                    <Button type="button" variant="secondary" className="w-full" onClick={handleBookRide}>
                      Confirm and Match Pool
                    </Button>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Corridor Preview */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl border bg-sidebar p-6 text-sidebar-foreground shadow-xl">
            <div className="mb-4 flex items-center justify-between text-xs text-sidebar-foreground/70">
              <span>LIVE CORRIDOR PREVIEW</span>
              <span>{city}</span>
            </div>
            <svg
              viewBox="0 0 400 280"
              className="w-full rounded-xl bg-sidebar-accent/70 p-3"
              role="img"
              aria-label="Shared commute route illustration"
            >
              <path
                d="M 35 230 C 110 210, 140 120, 210 130 C 280 140, 310 70, 365 45"
                fill="none"
                stroke="oklch(0.75 0.165 78)"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray="10 8"
              />
              <circle cx="35" cy="230" r="10" fill="oklch(0.52 0.12 190)" />
              <circle cx="210" cy="130" r="8" fill="oklch(0.75 0.165 78)" />
              <circle cx="365" cy="45" r="10" fill="oklch(0.75 0.165 78)" />
              <rect x="48" y="212" width="128" height="28" rx="6" fill="oklch(0.17 0.024 252)" />
              <text x="58" y="230" fill="white" fontSize="11" fontWeight="600">
                Pickup Hub
              </text>
              <rect x="235" y="28" width="118" height="28" rx="6" fill="oklch(0.17 0.024 252)" />
              <text x="245" y="46" fill="white" fontSize="11" fontWeight="600">
                Tech Park Drop
              </text>
            </svg>
            <div className="mt-5 grid grid-cols-3 gap-3 text-center">
              <div className="rounded-lg bg-sidebar-accent p-3">
                <p className="text-xl font-bold text-primary">58%</p>
                <p className="text-xs text-sidebar-foreground/70">Avg Savings</p>
              </div>
              <div className="rounded-lg bg-sidebar-accent p-3">
                <p className="text-xl font-bold text-primary">4.9★</p>
                <p className="text-xs text-sidebar-foreground/70">Driver Rating</p>
              </div>
              <div className="rounded-lg bg-sidebar-accent p-3">
                <p className="text-xl font-bold text-primary">100%</p>
                <p className="text-xs text-sidebar-foreground/70">ID Verified</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default HeroSection;
