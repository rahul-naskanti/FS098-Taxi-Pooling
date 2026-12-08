import React from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  Car,
  Clock,
  Leaf,
  Loader2,
  RefreshCw,
  Search,
  Ticket,
  User,
  Wallet,
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';

function PassengerOverview({
  stats,
  weeklySavingsData = [],
  upcomingRides = [],
  inProgressRides = [],
  activities = [],
  isLoading = false,
  errorMessage = '',
  onRefresh,
  userName = 'Passenger',
}) {
  const nextTrip = upcomingRides[0] || null;
  const activeTrip = inProgressRides[0] || null;

  const hasUsableSavings = Number(stats?.totalRides) > 0 && Number(stats?.moneySaved) > 0;
  const hasUsableCo2 = Number(stats?.totalRides) > 0 && Number(stats?.co2Reduced) > 0;
  const hasMeaningfulWeeklySavings =
    Array.isArray(weeklySavingsData) && weeklySavingsData.some((d) => Number(d?.amount) > 0);

  const metrics = [
    { label: 'Upcoming Trips', value: String(upcomingRides.length), icon: Ticket },
    { label: 'Total Commutes', value: `${stats?.totalRides ?? 0} trips`, icon: Car },
    ...(hasUsableSavings
      ? [
          {
            label: 'Est. Money Saved',
            value: `₹${stats.moneySaved}`,
            hint: 'Estimated vs solo taxi',
            icon: Wallet,
          },
        ]
      : []),
    ...(hasUsableCo2
      ? [
          {
            label: 'Est. CO₂ Reduced',
            value: `${stats.co2Reduced} kg`,
            hint: 'Estimated commute impact',
            icon: Leaf,
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      {/* Primary Action Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-card p-5">
        <div>
          <h2 className="text-2xl font-bold">Welcome back, {userName}</h2>
          <p className="text-sm text-muted-foreground">
            Book shared rides along your route or jump straight to your next trip.
          </p>
        </div>
        <Button asChild>
          <Link to="/passenger/find-rides">
            <Search className="mr-2 h-4 w-4" />
            Find a Ride
          </Link>
        </Button>
      </div>

      {errorMessage && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>{errorMessage}</span>
            {onRefresh && (
              <Button size="sm" variant="outline" onClick={onRefresh}>
                <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                Retry
              </Button>
            )}
          </AlertDescription>
        </Alert>
      )}

      {/* Next Action: Next Upcoming Booking */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
          <div>
            <CardTitle className="text-base">Next Upcoming Trip</CardTitle>
            {activeTrip && !nextTrip && (
              <p className="text-xs text-muted-foreground">
                You also have a trip currently in progress.
              </p>
            )}
          </div>
          <Link to="/passenger/bookings" className="text-xs font-medium text-teal hover:underline">
            View all
          </Link>
        </CardHeader>
        <CardContent>
          {isLoading && upcomingRides.length === 0 && !nextTrip ? (
            <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Loading upcoming trips...</span>
            </div>
          ) : !nextTrip ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed p-4 text-sm">
              <p className="text-muted-foreground">
                No upcoming bookings yet. Find a ride pool to book your next seat.
              </p>
              {activeTrip ? (
                <Button asChild size="sm" variant="outline">
                  <Link to={`/passenger/bookings?bookingId=${activeTrip.id}&tab=in_progress`}>
                    View trip in progress
                  </Link>
                </Button>
              ) : (
                <Button asChild size="sm" variant="outline">
                  <Link to="/passenger/find-rides">Find a Ride</Link>
                </Button>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border bg-muted/30 p-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">
                    {nextTrip.pickup} → {nextTrip.dropoff}
                  </span>
                  <Badge variant="default">{nextTrip.status}</Badge>
                  <Badge variant="outline" className="font-mono text-xs">
                    {nextTrip.bookingReference}
                  </Badge>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    {nextTrip.time}
                  </span>
                  <span className="flex items-center gap-1">
                    <User className="h-3.5 w-3.5" />
                    {nextTrip.driverName} · {nextTrip.vehicle}
                  </span>
                  <span>
                    {nextTrip.seatsBooked} {nextTrip.seatsBooked === 1 ? 'seat' : 'seats'} · ₹
                    {nextTrip.totalFare}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button asChild size="sm">
                  <Link to={`/passenger/bookings?bookingId=${nextTrip.id}&tab=upcoming`}>
                    View trip
                  </Link>
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Summary Metrics (only meaningful real & estimated figures) */}
      <div className={`grid gap-4 sm:grid-cols-2 ${metrics.length >= 4 ? 'lg:grid-cols-4' : metrics.length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-2'}`}>
        {metrics.map((m) => (
          <Card key={m.label}>
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <p className="text-xs font-medium text-muted-foreground">{m.label}</p>
                <p className="mt-1 text-2xl font-bold">{m.value}</p>
                {m.hint && <p className="mt-0.5 text-[11px] text-muted-foreground">{m.hint}</p>}
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                <m.icon className="h-5 w-5" />
              </span>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Meaningful Weekly Savings Chart + Real Recent Activity */}
      {(hasMeaningfulWeeklySavings || activities.length > 0) && (
        <div className="grid gap-6 lg:grid-cols-12">
          {hasMeaningfulWeeklySavings && (
            <Card className={activities.length > 0 ? 'lg:col-span-7' : 'lg:col-span-12'}>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-base">Weekly Commute Savings (Est. ₹)</CardTitle>
                <Badge variant="secondary">Estimated vs Solo Taxi</Badge>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weeklySavingsData}>
                    <XAxis dataKey="day" fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis fontSize={12} tickLine={false} axisLine={false} />
                    <Tooltip formatter={(value) => [`₹${value}`, 'Estimated Saved']} />
                    <Bar dataKey="amount" fill="var(--color-chart-1)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          {activities.length > 0 && (
            <Card className={hasMeaningfulWeeklySavings ? 'lg:col-span-5' : 'lg:col-span-12'}>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-base">Recent Activity</CardTitle>
                <Link
                  to="/passenger/bookings"
                  className="text-xs font-medium text-teal hover:underline"
                >
                  View all
                </Link>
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
          )}
        </div>
      )}
    </div>
  );
}

export default PassengerOverview;
