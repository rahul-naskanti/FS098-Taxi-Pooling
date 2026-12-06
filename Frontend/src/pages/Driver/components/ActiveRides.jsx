import React from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Users } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';

function ActiveRides({ activeRides, handleCancelRide }) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Active Rides</h2>
        <p className="text-sm text-muted-foreground">
          Monitor your active ride pools, seat occupancy, and cancellations.
        </p>
      </div>

      {activeRides.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 p-10 text-center">
            <p className="text-sm text-muted-foreground">No active ride pools right now.</p>
            <Button asChild>
              <Link to="/driver/create-ride">Create New Ride Pool</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {activeRides.map((r) => {
            const booked = r.passengersCount || 0;
            const total = booked + (r.seats || 0);
            const pct = total > 0 ? Math.round((booked / total) * 100) : 0;
            return (
              <Card key={r.id}>
                <CardContent className="space-y-4 p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold">
                        {r.pickup} → {r.dropoff}
                      </p>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Calendar className="h-3.5 w-3.5" />
                        {r.date} at {r.time}
                      </p>
                      {r.notes && (
                        <p className="mt-1 text-xs italic text-muted-foreground">“{r.notes}”</p>
                      )}
                    </div>
                    <Badge
                      variant={
                        r.status === 'Cancelled'
                          ? 'destructive'
                          : r.status === 'Completed'
                          ? 'secondary'
                          : 'default'
                      }
                    >
                      {r.status}
                    </Badge>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="flex items-center gap-1 text-muted-foreground">
                        <Users className="h-3.5 w-3.5" />
                        Seat Occupancy
                      </span>
                      <span className="font-medium">
                        {booked} booked · {r.seats} available
                      </span>
                    </div>
                    <Progress value={pct} />
                  </div>

                  <div className="flex items-center justify-between border-t pt-3">
                    <span className="font-bold">
                      ₹{r.price}{' '}
                      <span className="text-xs font-normal text-muted-foreground">/ seat</span>
                    </span>
                    {r.status === 'Active - Matching' && handleCancelRide && (
                      <Button variant="outline" size="sm" onClick={() => handleCancelRide(r.id)}>
                        Cancel Ride
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default ActiveRides;
