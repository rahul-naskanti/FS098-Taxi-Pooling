import React from 'react';
import { Check, X } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

function RideRequests({ rideRequests, handleAcceptRequest, handleRejectRequest }) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Ride Match Requests</h2>
        <p className="text-sm text-muted-foreground">
          Review pending commuter join requests on your active pool routes.
        </p>
      </div>

      {rideRequests.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            No passenger requests right now.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {rideRequests.map((req) => (
            <Card key={req.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{req.passengerName}</span>
                    {req.passengerCompany && (
                      <span className="text-xs text-muted-foreground">· {req.passengerCompany}</span>
                    )}
                    {req.match && <Badge variant="secondary">{req.match}% Match</Badge>}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {req.pickup} → {req.dropoff}
                  </p>
                </div>

                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={() => handleAcceptRequest(req.id, req.rideId, req.passengerName)}
                  >
                    <Check className="mr-1 h-4 w-4" />
                    Accept
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleRejectRequest(req.id, req.passengerName)}
                  >
                    <X className="mr-1 h-4 w-4" />
                    Decline
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export default RideRequests;
