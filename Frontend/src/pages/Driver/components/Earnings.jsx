import React from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

function Earnings({ stats, weeklyEarnings }) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Earnings</h2>
        <p className="text-sm text-muted-foreground">
          Track your driver balance, weekly earnings, and completed ride payouts.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs text-muted-foreground">Available Balance</p>
              <p className="mt-1 text-2xl font-bold">₹{stats.monthlyEarnings}</p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => toast.info('Withdrawal request noted for bank settlement.')}
            >
              Withdraw
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Weekly Earnings</p>
            <p className="mt-1 text-2xl font-bold">₹{Math.round(stats.monthlyEarnings * 0.15)}</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Completed Rides</p>
            <p className="mt-1 text-2xl font-bold">{stats.ridesGiven} pools</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Weekly Earnings Breakdown (₹)</CardTitle>
        </CardHeader>
        <CardContent className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={weeklyEarnings}>
              <XAxis dataKey="day" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis fontSize={12} tickLine={false} axisLine={false} />
              <Tooltip formatter={(value) => [`₹${value}`, 'Earned']} />
              <Bar dataKey="amount" fill="var(--color-chart-2)" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}

export default Earnings;
