import React from 'react';
import { Link } from 'react-router-dom';
import { PlusCircle, Car, Inbox, Wallet, Users, Clock, Check, X } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

function DriverOverview({
  stats,
  rideRequests,
  handleAcceptRequest,
  handleRejectRequest,
  activeRides,
  activities,
  setActiveTab,
  userName = 'Driver',
}) {
  const metrics = [
    { label: 'Active Pools', value: String(stats.activePools), icon: Car },
    { label: 'Rides Shared', value: `${stats.ridesGiven} pools`, icon: Inbox },
    { label: 'Monthly Earnings', value: `₹${stats.monthlyEarnings}`, icon: Wallet },
    { label: 'Passengers Carried', value: String(stats.totalPassengers), icon: Users },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-card p-5">
        <div>
          <h2 className="text-2xl font-bold">Welcome, {userName}</h2>
          <p className="text-sm text-muted-foreground">
            Publish a pool or review incoming commuter requests.
          </p>
        </div>
        <Button onClick={() => setActiveTab('createRide')}>
          <PlusCircle className="mr-2 h-4 w-4" />
          Create New Ride Pool
        </Button>
      </div>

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
            <CardTitle className="text-base">Pending Requests</CardTitle>
            <Link to="/driver/requests" className="text-xs font-medium text-teal hover:underline">
              Manage
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {rideRequests.length === 0 ? (
              <p className="text-sm text-muted-foreground">No pending requests right now.</p>
            ) : (
              rideRequests.slice(0, 4).map((req) => (
                <div
                  key={req.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-sm"
                >
                  <div>
                    <p className="font-semibold">
                      {req.passengerName}{' '}
                      {req.match && (
                        <Badge variant="secondary" className="ml-1 text-[10px]">
                          {req.match}% Match
                        </Badge>
                      )}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {req.pickup} → {req.dropoff}
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <Button
                      size="sm"
                      onClick={() => handleAcceptRequest(req.id, req.rideId, req.passengerName)}
                    >
                      <Check className="mr-1 h-3.5 w-3.5" />
                      Accept
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleRejectRequest(req.id, req.passengerName)}
                    >
                      <X className="mr-1 h-3.5 w-3.5" />
                      Reject
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Active Pools</CardTitle>
            <Link to="/driver/active-rides" className="text-xs font-medium text-teal hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {activeRides.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No active pools right now. Create a ride to begin matching passengers.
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
                      {r.passengersCount} joined · {r.seats} left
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
          <CardTitle className="text-base">Recent Activity</CardTitle>
        </CardHeader>
        <CardContent className="divide-y">
          {activities.map((a) => (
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
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

export default DriverOverview;
