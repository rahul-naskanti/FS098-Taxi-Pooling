import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Car,
  ShieldAlert,
  IndianRupee,
  Route as RouteIcon,
  CheckCircle2,
  BarChart3,
  ArrowRight,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { adminService } from '@/services/adminService';

function AdminDashboard() {
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalDrivers: 0,
    verifiedDrivers: 0,
    pendingVerifications: 0,
    rejectedVerifications: 0,
    activeRides: 0,
    inProgressRides: 0,
    completedRides: 0,
    totalBookings: 0,
    platformRevenue: 0,
    estimatedGrossFare: 0,
    estimatedCommission: 0,
  });

  const [charts, setCharts] = useState({
    weeklyRevenue: [],
    rideGrowth: [],
    bookingTrends: [],
  });

  const [recentActivities, setRecentActivities] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchDashboardData = async () => {
    try {
      const [statsRes, activityRes] = await Promise.all([
        adminService.getDashboardStats(),
        adminService.getRecentActivity(),
      ]);
      if (statsRes.success) {
        setStats(statsRes.stats);
        setCharts(statsRes.charts);
      }
      if (activityRes.success) {
        setRecentActivities(activityRes.activities);
      }
    } catch (err) {
      console.error('Error fetching admin dashboard stats:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  if (isLoading) {
    return (
      <div className="flex min-h-[360px] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  const trendData = (charts.rideGrowth || []).map((g, idx) => ({
    day: g.day,
    pools: g.count,
    bookings: charts.bookingTrends?.[idx]?.bookings ?? 0,
  }));

  const metricCards = [
    {
      label: 'Total Commuters',
      value: String(stats.totalUsers),
      sub: 'Registered passengers',
      icon: Users,
    },
    {
      label: 'Total Drivers',
      value: String(stats.totalDrivers),
      sub: `${stats.verifiedDrivers} verified · ${stats.pendingVerifications} pending`,
      icon: Car,
    },
    {
      label: 'Active Ride Pools',
      value: String(stats.activeRides),
      sub: `${stats.completedRides} completed · ${stats.totalBookings} bookings`,
      icon: RouteIcon,
    },
    {
      label: 'Settled Commission',
      value: `₹${stats.platformRevenue}`,
      sub: `Est. 10% fee from bookings: ₹${stats.estimatedCommission || 0}`,
      icon: IndianRupee,
    },
  ];

  return (
    <div className="space-y-6">
      {stats.pendingVerifications > 0 && (
        <Alert className="border-warning/50 bg-warning/10">
          <ShieldAlert className="h-4 w-4 text-warning" />
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong>
                {stats.pendingVerifications} driver verification
                {stats.pendingVerifications > 1 ? 's' : ''}
              </strong>{' '}
              awaiting document review.
            </span>
            <Button asChild size="sm">
              <Link to="/admin/verifications">Review Verifications</Link>
            </Button>
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metricCards.map((m) => (
          <Card key={m.label}>
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <p className="text-xs font-medium text-muted-foreground">{m.label}</p>
                <p className="mt-1 text-2xl font-bold">{m.value}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{m.sub}</p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                <m.icon className="h-5 w-5" />
              </span>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Weekly Estimated Commission from Bookings (₹)</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.weeklyRevenue}>
                <XAxis dataKey="day" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip formatter={(value) => [`₹${value}`, 'Est. Commission']} />
                <Bar dataKey="estimatedCommission" fill="var(--color-chart-1)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Weekly Pools & Instant Bookings</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendData}>
                <XAxis dataKey="day" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="bookings"
                  name="Bookings"
                  stroke="var(--color-chart-2)"
                  strokeWidth={2.5}
                />
                <Line
                  type="monotone"
                  dataKey="pools"
                  name="Pools"
                  stroke="var(--color-chart-3)"
                  strokeWidth={2.5}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Recently Registered Accounts</CardTitle>
            <Button asChild variant="outline" size="sm">
              <Link to="/admin/verifications">Go to Verifications</Link>
            </Button>
          </CardHeader>
          <CardContent className="divide-y">
            {recentActivities.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">
                No recent registrations found.
              </p>
            ) : (
              recentActivities.map((act) => (
                <div
                  key={act._id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm first:pt-0 last:pb-0"
                >
                  <div>
                    <p className="font-medium">
                      {act.fullName}{' '}
                      <span className="text-xs capitalize text-muted-foreground">({act.role})</span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {act.email} · Registered {new Date(act.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <Badge
                    variant={
                      act.verificationStatus === 'verified'
                        ? 'secondary'
                        : act.verificationStatus === 'rejected'
                          ? 'destructive'
                          : 'default'
                    }
                    className="capitalize"
                  >
                    {act.verificationStatus || 'pending'}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Admin Work Queues</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button asChild variant="outline" className="w-full justify-between">
              <Link to="/admin/verifications">
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-teal" />
                  Driver Verifications
                </span>
                <Badge variant={stats.pendingVerifications > 0 ? 'default' : 'secondary'}>
                  {stats.pendingVerifications} pending
                </Badge>
              </Link>
            </Button>
            <Button asChild variant="outline" className="w-full justify-between">
              <Link to="/admin/rides">
                <span className="flex items-center gap-2">
                  <RouteIcon className="h-4 w-4 text-primary" />
                  Ride Pools Ledger
                </span>
                <Badge variant="secondary">{stats.activeRides} active</Badge>
              </Link>
            </Button>
            <Button asChild variant="outline" className="w-full justify-between">
              <Link to="/admin/revenue">
                <span className="flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-muted-foreground" />
                  Revenue & Payouts
                </span>
                <ArrowRight className="h-4 w-4 text-muted-foreground" />
              </Link>
            </Button>
            <Button asChild variant="outline" className="w-full justify-between">
              <Link to="/admin/reports">
                <span className="flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-muted-foreground" />
                  Support Reports Queue
                </span>
                <ArrowRight className="h-4 w-4 text-muted-foreground" />
              </Link>
            </Button>
            <Button asChild variant="outline" className="w-full justify-between">
              <Link to="/admin/drivers">
                <span className="flex items-center gap-2">
                  <Car className="h-4 w-4 text-muted-foreground" />
                  Manage Drivers
                </span>
                <span className="text-xs text-muted-foreground">{stats.totalDrivers}</span>
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default AdminDashboard;
