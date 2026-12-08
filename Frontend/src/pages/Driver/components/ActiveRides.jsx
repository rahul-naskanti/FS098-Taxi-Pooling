import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, CheckCircle2, Copy, Flag, Play, Users, XCircle } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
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

import { ReportProblemDialog } from '@/components/common/ReportProblemDialog';

function ActiveRides({
  activeRides,
  handleStartRide,
  handleCompleteRide,
  handleCancelRide,
  handleDuplicateRide,
}) {
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [reportTarget, setReportTarget] = useState(null);

  const onCancelSubmit = async (e) => {
    e.preventDefault();
    if (!cancelTarget || !handleCancelRide) return;
    setSubmitting(true);
    const ok = await handleCancelRide(cancelTarget.id, cancelReason);
    setSubmitting(false);
    if (ok) {
      setCancelTarget(null);
      setCancelReason('');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Active Rides</h2>
        <p className="text-sm text-muted-foreground">
          Manage scheduled and in-progress trips with instant passenger manifest counts.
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
            const booked = r.bookedSeats ?? r.passengersCount ?? 0;
            const total = booked + (r.seats || 0);
            const pct = total > 0 ? Math.round((booked / total) * 100) : 0;
            const isActive = r.rawStatus === 'active';
            const isInProgress = r.rawStatus === 'in_progress';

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
                    <Badge variant={isInProgress ? 'secondary' : 'default'}>{r.status}</Badge>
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

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                    <span className="font-bold">
                      ₹{r.price}{' '}
                      <span className="text-xs font-normal text-muted-foreground">/ seat</span>
                    </span>

                    <div className="flex flex-wrap gap-2">
                      {handleDuplicateRide && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDuplicateRide(r)}
                          title="Duplicate as Draft"
                        >
                          <Copy className="mr-1 h-3.5 w-3.5" />
                          Duplicate
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setReportTarget(r)}
                        title="Report a Problem"
                      >
                        <Flag className="mr-1 h-3.5 w-3.5" />
                        Report
                      </Button>
                      {isActive && handleStartRide && (
                        <Button size="sm" variant="outline" onClick={() => handleStartRide(r.id)}>
                          <Play className="mr-1 h-3.5 w-3.5" />
                          Start Trip
                        </Button>
                      )}
                      {(isActive || isInProgress) && handleCompleteRide && (
                        <Button size="sm" onClick={() => handleCompleteRide(r.id)}>
                          <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                          Complete Trip
                        </Button>
                      )}
                      {(isActive || isInProgress) && handleCancelRide && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => {
                            setCancelTarget(r);
                            setCancelReason('');
                          }}
                        >
                          <XCircle className="mr-1 h-3.5 w-3.5" />
                          Cancel
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Cancel Trip Dialog requiring cancellation reason */}
      <Dialog open={!!cancelTarget} onOpenChange={(o) => !o && setCancelTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel Ride Pool</DialogTitle>
            <DialogDescription>
              {cancelTarget?.pickup} → {cancelTarget?.dropoff} ({cancelTarget?.bookedSeats || 0}{' '}
              booked seat(s) will be cancelled and notified).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={onCancelSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="driver-cancel-reason">Cancellation Reason *</Label>
              <Textarea
                id="driver-cancel-reason"
                rows={3}
                placeholder="Explain to passengers why this trip is being cancelled..."
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCancelTarget(null)}>
                Keep Trip
              </Button>
              <Button type="submit" variant="destructive" disabled={submitting}>
                {submitting ? 'Cancelling...' : 'Confirm Trip Cancellation'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ReportProblemDialog
        open={!!reportTarget}
        onOpenChange={(o) => !o && setReportTarget(null)}
        rideId={reportTarget?.id}
        contextLabel={
          reportTarget ? `Report issue for ride ${reportTarget.pickup} → ${reportTarget.dropoff}` : ''
        }
      />
    </div>
  );
}

export default ActiveRides;
