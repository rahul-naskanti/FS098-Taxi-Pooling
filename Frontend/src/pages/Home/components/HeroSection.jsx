import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  ArrowRight,
  MapPin,
  Navigation,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { isTokenExpired } from '@/utils/auth';

function HeroSection() {
  const navigate = useNavigate();
  const [pickup, setPickup] = useState('');
  const [dropoff, setDropoff] = useState('');
  const [formError, setFormError] = useState('');

  const handleSwap = () => {
    setPickup(dropoff);
    setDropoff(pickup);
    if (formError) setFormError('');
  };

  const handleFindRide = (e) => {
    e.preventDefault();
    const cleanPickup = pickup.trim();
    const cleanDrop = dropoff.trim();

    if (!cleanPickup || !cleanDrop) {
      setFormError('Please enter both pickup and drop-off locations to search.');
      return;
    }

    setFormError('');
    const targetUrl = `/passenger/find-rides?pickup=${encodeURIComponent(
      cleanPickup
    )}&drop=${encodeURIComponent(cleanDrop)}`;

    const token = sessionStorage.getItem('token');
    const role = sessionStorage.getItem('role');

    if (token && !isTokenExpired(token) && role === 'passenger') {
      navigate(targetUrl);
      return;
    }

    navigate(`/login?redirect=${encodeURIComponent(targetUrl)}`);
  };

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
              <ShieldCheck className="h-3.5 w-3.5 text-teal" />
              Verified Drivers · Per-Seat Fares
            </span>
          </div>

          <div className="space-y-3">
            <h1 className="text-4xl font-bold leading-tight tracking-tight text-foreground sm:text-5xl lg:text-6xl">
              Find a shared ride along your daily route.
            </h1>
            <p className="max-w-xl text-base text-muted-foreground sm:text-lg">
              Search active carpools published by drivers heading your way with transparent per-seat fares and instant seat confirmation.
            </p>
          </div>

          {/* Real Find a Ride Search Card */}
          <Card className="border-border/80 shadow-md">
            <CardContent className="space-y-4 p-5">
              <div>
                <h2 className="text-base font-semibold text-foreground">Find a Ride</h2>
                <p className="text-xs text-muted-foreground">
                  Search published pools directly in your passenger account.
                </p>
              </div>

              <form onSubmit={handleFindRide} className="space-y-4" noValidate>
                <div className="grid items-end gap-3 sm:grid-cols-12">
                  <div className="space-y-1.5 sm:col-span-5">
                    <Label htmlFor="home-pickup">Pickup location</Label>
                    <div className="relative">
                      <MapPin className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-teal" />
                      <Input
                        id="home-pickup"
                        value={pickup}
                        onChange={(e) => {
                          setPickup(e.target.value);
                          if (formError) setFormError('');
                        }}
                        placeholder="Leaving from..."
                        className="pl-9"
                        required
                      />
                    </div>
                  </div>

                  <div className="flex justify-center sm:col-span-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={handleSwap}
                      aria-label="Swap pickup and drop-off"
                      title="Swap locations"
                    >
                      <ArrowLeftRight className="h-4 w-4" />
                    </Button>
                  </div>

                  <div className="space-y-1.5 sm:col-span-5">
                    <Label htmlFor="home-dropoff">Drop-off location</Label>
                    <div className="relative">
                      <Navigation className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-primary" />
                      <Input
                        id="home-dropoff"
                        value={dropoff}
                        onChange={(e) => {
                          setDropoff(e.target.value);
                          if (formError) setFormError('');
                        }}
                        placeholder="Going to..."
                        className="pl-9"
                        required
                      />
                    </div>
                  </div>
                </div>

                {formError && <p className="text-xs text-destructive">{formError}</p>}

                <div className="flex flex-wrap items-center gap-3">
                  <Button type="submit">
                    <Search className="mr-1.5 h-4 w-4" />
                    Find a Ride
                  </Button>
                  <Button asChild variant="outline">
                    <Link to="/signup">
                      Create Free Account <ArrowRight className="ml-1.5 h-4 w-4" />
                    </Link>
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Corridor Illustration */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl border bg-sidebar p-6 text-sidebar-foreground shadow-xl">
            <div className="mb-4 flex items-center justify-between text-xs text-sidebar-foreground/70">
              <span>SHARED COMMUTE CORRIDOR</span>
              <span>FS098 TaxiPool</span>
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
                Destination Hub
              </text>
            </svg>
            <div className="mt-5 grid grid-cols-3 gap-3 text-center">
              <div className="rounded-lg bg-sidebar-accent p-3">
                <p className="text-sm font-bold text-primary">Fixed Seats</p>
                <p className="mt-0.5 text-xs text-sidebar-foreground/70">Upfront fares</p>
              </div>
              <div className="rounded-lg bg-sidebar-accent p-3">
                <p className="text-sm font-bold text-primary">Verified</p>
                <p className="mt-0.5 text-xs text-sidebar-foreground/70">Driver checks</p>
              </div>
              <div className="rounded-lg bg-sidebar-accent p-3">
                <p className="text-sm font-bold text-primary">Instant</p>
                <p className="mt-0.5 text-xs text-sidebar-foreground/70">Confirmation</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default HeroSection;
