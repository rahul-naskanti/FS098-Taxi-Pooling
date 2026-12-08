import React from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { Info } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';

function Earnings({ stats, earningsSummary, weeklyEarnings = [] }) {
  const summary = earningsSummary || {
    estimatedGrossFare: stats.estimatedGrossFare || 0,
    completedGrossFare: stats.completedGrossFare || 0,
    estimatedCommission: stats.estimatedCommission || 0,
    estimatedNetEarnings: stats.estimatedNetEarnings ?? stats.monthlyEarnings ?? 0,
    collectedPayment: stats.collectedPayment || 0,
    settledPayout: stats.settledPayout || 0,
    hasPaymentGateway: false,
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Earnings & Settlement Summary</h2>
        <p className="text-sm text-muted-foreground">
          Separates estimated fare from confirmed bookings against collected and settled payouts.
        </p>
      </div>

      {!summary.hasPaymentGateway && (
        <Alert>
          <Info className="h-4 w-4" />
          <AlertDescription>
            Online payment settlement is not enabled yet. Confirmed fares below reflect estimated passenger
            trip charges (settled gateway collections and payouts remain ₹0 until payment processing is
            connected).
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Estimated Fare (All Confirmed)</p>
            <p className="mt-1 text-2xl font-bold">₹{summary.estimatedGrossFare}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">Excludes cancelled bookings</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Est. Driver Net (Completed, 90%)</p>
            <p className="mt-1 text-2xl font-bold">₹{summary.estimatedNetEarnings}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              From ₹{summary.completedGrossFare} completed gross (est. 10% fee: ₹
              {summary.estimatedCommission})
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Collected Payments (Gateway)</p>
            <p className="mt-1 text-2xl font-bold">₹{summary.collectedPayment}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Simulated & refunded records excluded
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Settled Payout</p>
            <p className="mt-1 text-2xl font-bold">₹{summary.settledPayout}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {stats.ridesGiven} ride pools published
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Weekly Estimated Net Earnings (Completed Trips, ₹)</CardTitle>
        </CardHeader>
        <CardContent className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={weeklyEarnings}>
              <XAxis dataKey="day" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis fontSize={12} tickLine={false} axisLine={false} />
              <Tooltip formatter={(value) => [`₹${value}`, 'Est. Net (90%)']} />
              <Bar dataKey="amount" fill="var(--color-chart-2)" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}

export default Earnings;
