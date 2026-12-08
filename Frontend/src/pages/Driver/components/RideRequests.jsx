import React, { useState } from 'react';
import { Calendar, Flag, Phone, Ticket, Users, X } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

import { rideService } from '@/services/rideService';
import { ReportProblemDialog } from '@/components/common/ReportProblemDialog';

function RideRequests({ manifestEntries = [], handleRemovePassenger }) {
  const [removeTarget, setRemoveTarget] = useState(null);
  const [removeReason, setRemoveReason] = useState('');
  const [removing, setRemoving] = useState(false);
  const [reportTarget, setReportTarget] = useState(null);

  const activeManifest = manifestEntries.filter((m) => m.bookingStatus === 'active');
  const pastManifest = manifestEntries.filter((m) => m.bookingStatus !== 'active');

  const onConfirmRemove = async (e) => {
    e.preventDefault();
    if (!removeTarget || !handleRemovePassenger) return;
    setRemoving(true);
    const ok = await handleRemovePassenger(
      removeTarget.rideId,
      removeTarget.passengerId,
      removeTarget.passengerName,
      removeReason
    );
    setRemoving(false);
    if (ok) {
      setRemoveTarget(null);
      setRemoveReason('');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Passenger Manifest</h2>
        <p className="text-sm text-muted-foreground">
          Confirmed instant bookings for your rides, including seats reserved and passenger contact info.
        </p>
      </div>

      {activeManifest.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            No confirmed active passenger bookings right now.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {activeManifest.map((entry) => (
            <Card key={entry.bookingId}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{entry.passengerName}</span>
                    <Badge variant="default">Confirmed</Badge>
                    <Badge variant="outline" className="gap-1 font-mono text-xs">
                      <Ticket className="h-3 w-3" />
                      {entry.bookingReference}
                    </Badge>
                  </div>
                  <p className="text-sm font-medium">
                    {entry.pickupLocation} → {entry.dropLocation}
                  </p>
                  <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" />
                      {entry.seatsBooked} {entry.seatsBooked === 1 ? 'seat' : 'seats'} reserved · Est. ₹
                      {entry.totalFare}
                    </span>
                    <span className="flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {entry.departureDate} at {entry.departureTime}
                    </span>
                    {entry.passengerPhone ? (
                      <span className="flex items-center gap-1 text-teal">
                        <Phone className="h-3.5 w-3.5" />
                        {entry.passengerPhone}
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setReportTarget(entry)}
                  >
                    <Flag className="mr-1 h-3.5 w-3.5" />
                    Report
                  </Button>
                  {handleRemovePassenger && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => {
                        setRemoveTarget(entry);
                        setRemoveReason('');
                      }}
                    >
                      <X className="mr-1 h-4 w-4" />
                      Cancel Booking
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {pastManifest.length > 0 && (
        <div className="space-y-3 pt-2">
          <h3 className="text-sm font-semibold text-muted-foreground">
            Completed & Cancelled Manifest Entries
          </h3>
          <div className="space-y-2">
            {pastManifest.slice(0, 10).map((entry) => (
              <div
                key={entry.bookingId}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/20 p-3 text-sm"
              >
                <div>
                  <p className="font-medium">
                    {entry.passengerName}{' '}
                    <span className="font-mono text-xs text-muted-foreground">
                      ({entry.bookingReference})
                    </span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {entry.pickupLocation} → {entry.dropLocation} · {entry.seatsBooked} seat(s) · ₹
                    {entry.totalFare}
                  </p>
                  {entry.cancellationReason ? (
                    <p className="text-xs text-destructive">Reason: {entry.cancellationReason}</p>
                  ) : null}
                </div>
                <Badge
                  variant={entry.bookingStatus === 'cancelled' ? 'destructive' : 'secondary'}
                  className="capitalize"
                >
                  {entry.bookingStatus}
                </Badge>
              </div>
            ))}
          </div>
        </div>
      )}

      <Dialog open={!!removeTarget} onOpenChange={(o) => !o && setRemoveTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove Passenger Booking</DialogTitle>
            <DialogDescription>
              Cancel {removeTarget?.passengerName}&apos;s reservation ({removeTarget?.seatsBooked} seat(s))
              and restore seats to the ride pool.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={onConfirmRemove} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="remove-reason">Reason</Label>
              <Textarea
                id="remove-reason"
                rows={3}
                placeholder="Reason for removing passenger from manifest..."
                value={removeReason}
                onChange={(e) => setRemoveReason(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRemoveTarget(null)}>
                Keep Passenger
              </Button>
              <Button type="submit" variant="destructive" disabled={removing}>
                {removing ? 'Removing...' : 'Confirm Removal'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ReportProblemDialog
        open={!!reportTarget}
        onOpenChange={(o) => !o && setReportTarget(null)}
        bookingId={reportTarget?.bookingId}
        rideId={reportTarget?.rideId}
        contextLabel={
          reportTarget
            ? `Report issue with ${reportTarget.passengerName} (${reportTarget.bookingReference})`
            : ''
        }
      />
    </div>
  );
}

export default RideRequests;
