import React, { useState, useEffect } from 'react';
import { Info } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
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
    totalCollectedPayment = 0,
    totalSettledPayout = 0,
    estimatedGrossFare = 0,
    completedGrossFare = 0,
    estimatedCommission = 0,
    estimatedDriverPayout = 0,
    excludedSimulatedOrRefundedCount = 0,
    hasPaymentGateway = false,
    totalCompletedRides = 0,
    topDrivers = [],
    driverRevenues = [],
    weeklyRevenueAgg = [],
    profitability = { averagePricePerSeat: 0, averagePassengersPerRide: 0 },
  } = data || {};

  const chartData = weeklyRevenueAgg.map((d) => ({
    date: new Date(d._id).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }),
    estimatedCommission: Math.round(d.estimatedCommission || 0),
    collected: Math.round(d.collected || 0),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Revenue & Settlement Analytics</h2>
        <p className="text-sm text-muted-foreground">
          Separates estimated booking fares from real collected payments and settled driver payouts.
        </p>
      </div>

      {!hasPaymentGateway && (
        <Alert>
          <Info className="h-4 w-4" />
          <AlertDescription>
            Simulated wallet intents and refunded bookings ({excludedSimulatedOrRefundedCount} record(s))
            are excluded from settled totals. Collected payments and settled payouts remain ₹0 until real
            payment gateway processing is integrated separately.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Estimated Booking Fare</p>
            <p className="mt-1 text-2xl font-bold">₹{estimatedGrossFare}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Completed trips fare: ₹{completedGrossFare}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Collected Payments (Settled)</p>
            <p className="mt-1 text-2xl font-bold">₹{totalCollectedPayment}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Settled commission: ₹{totalRevenue} · Payout: ₹{totalSettledPayout}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Est. Platform Fee (10% Completed)</p>
            <p className="mt-1 text-2xl font-bold">₹{estimatedCommission}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Est. Driver Net (90%): ₹{estimatedDriverPayout}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Completed Pools</p>
            <p className="mt-1 text-2xl font-bold">{totalCompletedRides}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Avg seat ₹{profitability.averagePricePerSeat} · {profitability.averagePassengersPerRide}{' '}
              pax/ride
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader>
            <CardTitle className="text-base">30-Day Estimated Commission from Bookings (₹)</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            {chartData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                No non-cancelled booking revenue in the last 30 days.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <XAxis dataKey="date" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip formatter={(value) => [`₹${value}`, 'Est. Commission']} />
                  <Area
                    type="monotone"
                    dataKey="estimatedCommission"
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
            <CardTitle className="text-base">Top Drivers by Estimated Fare</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {topDrivers.length === 0 ? (
              <p className="text-sm text-muted-foreground">No non-cancelled bookings logged.</p>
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
                      {driver.ridesCompletedCount} completed · {driver.activeBookingsCount || 0} active
                    </p>
                  </div>
                  <Badge variant="secondary">Est. ₹{driver.estimatedGrossFare}</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Driver Estimated Fare & Settlement Ledger</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Driver</TableHead>
                <TableHead>Bookings</TableHead>
                <TableHead>Estimated Fare</TableHead>
                <TableHead>Est. Driver Net (90%)</TableHead>
                <TableHead>Collected Payment</TableHead>
                <TableHead>Settled Payout</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {driverRevenues.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                    No driver booking logs available.
                  </TableCell>
                </TableRow>
              ) : (
                driverRevenues.map((driver) => (
                  <TableRow key={driver.driverId}>
                    <TableCell className="font-medium">{driver.driverName}</TableCell>
                    <TableCell>
                      {driver.ridesCompletedCount} completed / {driver.activeBookingsCount || 0} active
                    </TableCell>
                    <TableCell>₹{(driver.estimatedGrossFare || 0).toLocaleString()}</TableCell>
                    <TableCell>₹{(driver.estimatedNetEarnings || 0).toLocaleString()}</TableCell>
                    <TableCell>₹{(driver.collectedPayment || 0).toLocaleString()}</TableCell>
                    <TableCell className="font-semibold">
                      ₹{(driver.settledPayout || 0).toLocaleString()}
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
