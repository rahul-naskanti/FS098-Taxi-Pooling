import React from 'react';
import { Link } from 'react-router-dom';
import { Search, Wallet, Car, Leaf, Ticket, Clock } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

function PassengerOverview({
  stats,
  weeklySavingsData,
  upcomingRides,
  handleCancelBooking,
  activities,
  setActiveTab,
  userName = 'Passenger',
}) {
  const metrics = [
    { label: 'Active Pools', value: String(stats.activePools), icon: Ticket },
    { label: 'Total Commutes', value: `${stats.totalRides} trips`, icon: Car },
    { label: 'Money Saved', value: `₹${stats.moneySaved}`, icon: Wallet },
    { label: 'CO₂ Reduced', value: `${stats.co2Reduced} kg`, icon: Leaf },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-card p-5">
        <div>
          <h2 className="text-2xl font-bold">Welcome back, {userName}</h2>
          <p className="text-sm text-muted-foreground">
            Save money and reduce carbon emissions on your daily commutes.
          </p>
        </div>
        <Button onClick={() => setActiveTab('findRides')}>
          <Search className="mr-2 h-4 w-4" />
          Find Ride Pool
        </Button>
      </div>

      {/* Stat Cards */}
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

      {/* Chart + Upcoming Bookings */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Weekly Commute Savings (₹)</CardTitle>
            <Badge variant="secondary">TaxiPool vs Solo Taxi</Badge>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklySavingsData}>
                <XAxis dataKey="day" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip formatter={(value) => [`₹${value}`, 'Saved']} />
                <Bar dataKey="amount" fill="var(--color-chart-1)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Upcoming Bookings</CardTitle>
            <Link to="/passenger/bookings" className="text-xs font-medium text-teal hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {upcomingRides.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No upcoming bookings yet. Find a ride pool to book a seat.
              </p>
            ) : (
              upcomingRides.slice(0, 3).map((b) => (
                <div key={b.id} className="rounded-lg border p-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">
                      {b.pickup} → {b.dropoff}
                    </span>
                    <Badge variant="secondary">₹{b.price}</Badge>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span>
                      {b.time} · {b.driverName}
                    </span>
                    {b.status === 'Confirmed' && (
                      <button
                        type="button"
                        onClick={() => handleCancelBooking(b.id)}
                        className="cursor-pointer font-medium text-destructive hover:underline"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Activity */}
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

export default PassengerOverview;
