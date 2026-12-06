import React from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Car, User } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

function MyBookings({ upcomingRides, handleCancelBooking }) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">My Bookings</h2>
        <p className="text-sm text-muted-foreground">
          Manage your active carpool rides and match queues.
        </p>
      </div>

      {upcomingRides.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 p-10 text-center">
            <p className="text-sm text-muted-foreground">
              You don&apos;t have any booked rides at the moment.
            </p>
            <Button asChild>
              <Link to="/passenger/find-rides">Find a Ride Pool</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {upcomingRides.map((b) => (
            <Card key={b.id}>
              <CardContent className="space-y-4 p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">{b.pickup}</p>
                    <p className="text-xs text-muted-foreground">to {b.dropoff}</p>
                  </div>
                  <Badge
                    variant={b.status === 'Confirmed' ? 'default' : b.status === 'Cancelled' ? 'destructive' : 'secondary'}
                    className="capitalize"
                  >
                    {b.status}
                  </Badge>
                </div>

                <div className="space-y-1.5 text-sm text-muted-foreground">
                  <p className="flex items-center gap-2">
                    <User className="h-4 w-4" />
                    {b.driverName}
                  </p>
                  <p className="flex items-center gap-2">
                    <Car className="h-4 w-4" />
                    {b.vehicle}
                  </p>
                  <p className="flex items-center gap-2">
                    <Calendar className="h-4 w-4" />
                    {b.time}
                  </p>
                </div>

                <div className="flex items-center justify-between border-t pt-3">
                  <span className="text-lg font-bold">₹{b.price}</span>
                  {b.status === 'Confirmed' && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleCancelBooking(b.id)}
                    >
                      Cancel Booking
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export default MyBookings;
