import React, { useState, useEffect } from 'react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { adminService } from '@/services/adminService';

function AdminRevenue() {
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchRevenue = async () => {
      try {
        const res = await adminService.getRevenueAnalytics();
        if (res.success) {
          setData(res);
        }
      } catch (err) {
        console.error('Error fetching revenue analytics:', err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchRevenue();
  }, []);

  if (isLoading) {
    return (
      <div className="flex min-h-[360px] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  const {
    totalRevenue = 0,
    totalCompletedRides = 0,
    topDrivers = [],
    driverRevenues = [],
    weeklyRevenueAgg = [],
    profitability = { averagePricePerSeat: 0, averagePassengersPerRide: 0 },
  } = data || {};

  const chartData = weeklyRevenueAgg.map((d) => ({
    date: new Date(d._id).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }),
    revenue: Math.round(d.revenue),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Revenue Analytics</h2>
        <p className="text-sm text-muted-foreground">
          Monitor platform commission shares, net driver payouts, and booking revenues.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Total Commission (10%)</p>
            <p className="mt-1 text-2xl font-bold">₹{totalRevenue}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Completed Commutes</p>
            <p className="mt-1 text-2xl font-bold">{totalCompletedRides}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Average Price / Seat</p>
            <p className="mt-1 text-2xl font-bold">₹{profitability.averagePricePerSeat}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Passengers / Completed Pool</p>
            <p className="mt-1 text-2xl font-bold">{profitability.averagePassengersPerRide}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader>
            <CardTitle className="text-base">Daily Commission Revenue (₹)</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            {chartData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                No completed rides revenue found in the last 30 days.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <XAxis dataKey="date" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip formatter={(value) => [`₹${value}`, 'Commission']} />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="var(--color-chart-2)"
                    fill="var(--color-chart-2)"
                    fillOpacity={0.2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle className="text-base">Top Contributing Drivers</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {topDrivers.length === 0 ? (
              <p className="text-sm text-muted-foreground">No earnings contributions logged.</p>
            ) : (
              topDrivers.map((driver, idx) => (
                <div
                  key={driver.driverId}
                  className="flex items-center justify-between rounded-lg border p-3 text-sm"
                >
                  <div>
                    <p className="font-semibold">
                      #{idx + 1} {driver.driverName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {driver.ridesCompletedCount} completed rides
                    </p>
                  </div>
                  <Badge variant="secondary">₹{Math.round(driver.platformCommission)}</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Driver Payout Ledger</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Driver</TableHead>
                <TableHead>Rides</TableHead>
                <TableHead>Gross Collections</TableHead>
                <TableHead>Commission (10%)</TableHead>
                <TableHead>Driver Payout (90%)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {driverRevenues.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                    No payout logs available.
                  </TableCell>
                </TableRow>
              ) : (
                driverRevenues.map((driver) => (
                  <TableRow key={driver.driverId}>
                    <TableCell className="font-medium">{driver.driverName}</TableCell>
                    <TableCell>{driver.ridesCompletedCount}</TableCell>
                    <TableCell>₹{Math.round(driver.grossEarnings).toLocaleString()}</TableCell>
                    <TableCell>₹{Math.round(driver.platformCommission).toLocaleString()}</TableCell>
                    <TableCell className="font-semibold">
                      ₹{Math.round(driver.netEarnings).toLocaleString()}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

export default AdminRevenue;
