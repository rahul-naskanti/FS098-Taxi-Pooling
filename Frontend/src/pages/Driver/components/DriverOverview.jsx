import React from 'react';
import { Link } from 'react-router-dom';
import { Plus, PlusCircle, Car, Inbox, Wallet, Users, Clock } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

function DriverOverview({
  stats,
  manifestEntries = [],
  activeRides = [],
  activities = [],
  setActiveTab,
  userName = 'Driver',
  isVerifiedDriver = true,
  verificationStatus = 'verified',
  rejectionReason = '',
}) {
  const confirmedActive = manifestEntries.filter((m) => m.bookingStatus === 'active');

  const metrics = [
    { label: 'Active Pools', value: String(stats.activePools), icon: Car },
    { label: 'Rides Published', value: `${stats.ridesGiven} pools`, icon: Inbox },
    { label: 'Est. Completed Net', value: `₹${stats.estimatedNetEarnings ?? stats.monthlyEarnings}`, icon: Wallet },
    { label: 'Passengers Booked', value: String(stats.totalPassengers), icon: Users },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-card p-5">
        <div>
          <h2 className="text-2xl font-bold">Welcome, {userName}</h2>
          <p className="text-sm text-muted-foreground">
            Publish a pool or view your confirmed passenger manifest.
          </p>
        </div>
        <Button asChild>
          <Link to="/driver/create-ride">
            <Plus className="mr-2 h-4 w-4" />
            Publish Ride
          </Link>
        </Button>
      </div>

      {!isVerifiedDriver && (
        <div
          className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4 ${
            verificationStatus === 'rejected'
              ? 'border-destructive/40 bg-destructive/10 text-destructive'
              : 'border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200'
          }`}
          role="alert"
        >
          <div className="space-y-1 text-sm">
            <p className="font-semibold">
              {verificationStatus === 'rejected'
                ? 'Verification Rejected — Publishing Locked'
                : 'Account Pending Verification — Publishing Locked'}
            </p>
            <p className="opacity-90">
              {verificationStatus === 'rejected'
                ? rejectionReason ||
                  'Your submitted driver documents were rejected. Resubmit updated documents in Profile & Verification before publishing rides.'
                : 'An administrator must verify your license and vehicle documents before you can publish rides.'}
            </p>
          </div>
          <Button asChild size="sm" variant={verificationStatus === 'rejected' ? 'destructive' : 'outline'}>
            <Link to="/driver/profile">Profile &amp; Verification</Link>
          </Button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((m) => (
          <Card key={m.label}>
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <p className="text-xs font-medium text-muted-foreground">{m.label}</p>
                <p className="mt-1 text-2xl font-bold">{m.value}</p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                <m.icon className="h-5 w-5" />
              </span>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Confirmed Passenger Manifest</CardTitle>
            <Link to="/driver/requests" className="text-xs font-medium text-teal hover:underline">
              Open Manifest
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {confirmedActive.length === 0 ? (
              <p className="text-sm text-muted-foreground">No confirmed passengers yet.</p>
            ) : (
              confirmedActive.slice(0, 4).map((entry) => (
                <div
                  key={entry.bookingId}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-sm"
                >
                  <div>
                    <p className="font-semibold">
                      {entry.passengerName}{' '}
                      <Badge variant="outline" className="ml-1 font-mono text-[10px]">
                        {entry.seatsBooked} {entry.seatsBooked === 1 ? 'seat' : 'seats'}
                      </Badge>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {entry.pickupLocation} → {entry.dropLocation} · {entry.departureTime}
                    </p>
                  </div>
                  <Badge variant="secondary">Est. ₹{entry.totalFare}</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Active Pools</CardTitle>
            <Link to="/driver/active-rides" className="text-xs font-medium text-teal hover:underline">
              Manage trips
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {activeRides.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No active pools right now. Create a ride to start accepting instant bookings.
              </p>
            ) : (
              activeRides.slice(0, 4).map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between gap-2 rounded-lg border p-3 text-sm"
                >
                  <div>
                    <p className="font-semibold">
                      {r.pickup} → {r.dropoff}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {r.date} at {r.time}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">
                      {r.bookedSeats ?? r.passengersCount} booked · {r.seats} left
                    </Badge>
                    <Badge variant="secondary">₹{r.price}</Badge>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent Ride Activity</CardTitle>
        </CardHeader>
        <CardContent className="divide-y">
          {activities.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">
              Publish your first ride pool to see recent trip updates here.
            </p>
          ) : (
            activities.map((a) => (
              <div
                key={a.id}
                className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
              >
                <p className="text-sm font-medium">{a.text}</p>
                <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                  <Clock className="h-3.5 w-3.5" />
                  {a.time}
                </span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default DriverOverview;
