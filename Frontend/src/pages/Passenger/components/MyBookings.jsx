import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Calendar, Car, Eye, Flag, Phone, Ticket, User, Users } from 'lucide-react';
import { toast } from 'sonner';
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

function MyBookings({ upcomingRides, handleCancelBooking }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [detailBooking, setDetailBooking] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const [reportTarget, setReportTarget] = useState(null);

  const openDetailModal = async (booking) => {
    setDetailBooking(booking);
    setLoadingDetail(true);
    try {
      const res = await rideService.getBookingById(booking.bookingId || booking.id);
      if (res.success && res.booking) {
        const d = res.booking;
        setDetailBooking({
          ...booking,
          ...d,
          driverName: d.driver?.fullName || booking.driverName,
          driverPhone: d.driver?.phone || booking.driverPhone,
          vehicle:
            d.vehicleName || d.driver?.vehicleName
              ? `${d.vehicleName || d.driver.vehicleName}${d.vehicleNumber || d.driver?.vehicleNumber ? ` (${d.vehicleNumber || d.driver.vehicleNumber})` : ''}`
              : booking.vehicle,
          pickup: d.pickupLocation || booking.pickup,
          dropoff: d.dropLocation || booking.dropoff,
          departureDate: d.departureDate || booking.departureDate,
          departureTime: d.departureTime || booking.departureTime,
          totalFare: d.totalFare ?? booking.totalFare,
          farePerSeat: d.farePerSeat ?? booking.farePerSeat,
          seatsBooked: d.seatsBooked ?? booking.seatsBooked,
        });
      }
    } catch (err) {
      toast.error(err.message || 'Could not load full booking details');
    } finally {
      setLoadingDetail(false);
    }
  };

  useEffect(() => {
    const queryBookingId = searchParams.get('bookingId');
    if (queryBookingId && upcomingRides.length > 0 && !detailBooking) {
      const match = upcomingRides.find(
        (b) => String(b.id) === queryBookingId || String(b.bookingId) === queryBookingId
      );
      if (match) {
        openDetailModal(match);
        setSearchParams({}, { replace: true });
      }
    }
  }, [searchParams, upcomingRides]);

  const submitCancel = async (e) => {
    e.preventDefault();
    if (!cancelTarget) return;
    setCancelling(true);
    const ok = await handleCancelBooking(cancelTarget.bookingId || cancelTarget.id, cancelReason);
    setCancelling(false);
    if (ok) {
      setCancelTarget(null);
      setCancelReason('');
      if (detailBooking && (detailBooking.id === cancelTarget.id || detailBooking.bookingId === cancelTarget.bookingId)) {
        setDetailBooking(null);
      }
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">My Bookings</h2>
        <p className="text-sm text-muted-foreground">
          Confirmed seat reservations with instant ticket details and driver contact information.
        </p>
      </div>

      {upcomingRides.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 p-10 text-center">
            <p className="text-sm text-muted-foreground">
              You don&apos;t have any active confirmed bookings right now.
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
                    <p className="font-mono text-xs text-muted-foreground">{b.bookingReference}</p>
                    <p className="font-semibold">{b.pickup}</p>
                    <p className="text-xs text-muted-foreground">to {b.dropoff}</p>
                  </div>
                  <Badge
                    variant={
                      b.status === 'Confirmed'
                        ? 'default'
                        : b.status === 'In Progress'
                          ? 'secondary'
                          : 'destructive'
                    }
                  >
                    {b.status}
                  </Badge>
                </div>

                <div className="space-y-1.5 text-sm text-muted-foreground">
                  <p className="flex items-center gap-2">
                    <User className="h-4 w-4 shrink-0" />
                    <span>{b.driverName}</span>
                  </p>
                  {b.driverPhone ? (
                    <p className="flex items-center gap-2 text-foreground">
                      <Phone className="h-4 w-4 shrink-0 text-teal" />
                      <span>{b.driverPhone}</span>
                    </p>
                  ) : null}
                  <p className="flex items-center gap-2">
                    <Car className="h-4 w-4 shrink-0" />
                    <span>{b.vehicle}</span>
                  </p>
                  <p className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 shrink-0" />
                    <span>{b.time}</span>
                  </p>
                  <p className="flex items-center gap-2">
                    <Users className="h-4 w-4 shrink-0" />
                    <span>
                      {b.seatsBooked} {b.seatsBooked === 1 ? 'seat' : 'seats'} reserved (₹{b.farePerSeat}/seat)
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                  <div>
                    <span className="text-lg font-bold">₹{b.totalFare}</span>
                    <span className="ml-1.5 text-xs text-muted-foreground">total fare</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" onClick={() => openDetailModal(b)}>
                      <Eye className="mr-1.5 h-3.5 w-3.5" />
                      Ticket
                    </Button>
                    {b.status === 'Confirmed' && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => {
                          setCancelTarget(b);
                          setCancelReason('');
                        }}
                      >
                        Cancel
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Booking Detail / Ticket Dialog */}
      <Dialog open={!!detailBooking} onOpenChange={(o) => !o && setDetailBooking(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Ticket className="h-5 w-5 text-primary" />
              Booking Ticket · {detailBooking?.bookingReference}
            </DialogTitle>
            <DialogDescription>
              Authoritative reservation details for {detailBooking?.pickup} → {detailBooking?.dropoff}
            </DialogDescription>
          </DialogHeader>

          {detailBooking && (
            <div className="space-y-4 text-sm">
              {loadingDetail ? (
                <p className="text-xs text-muted-foreground">Refreshing booking details...</p>
              ) : null}

              <div className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/40 p-3">
                <div>
                  <p className="text-xs text-muted-foreground">Pickup</p>
                  <p className="font-medium">{detailBooking.pickup}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Drop-off</p>
                  <p className="font-medium">{detailBooking.dropoff}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Departure</p>
                  <p className="font-medium">
                    {detailBooking.departureDate} at {detailBooking.departureTime}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Seats & Fare</p>
                  <p className="font-medium">
                    {detailBooking.seatsBooked} seat(s) · ₹{detailBooking.totalFare}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Driver</p>
                  <p className="font-medium">{detailBooking.driverName}</p>
                  {detailBooking.driverPhone ? (
                    <p className="text-xs text-teal">{detailBooking.driverPhone}</p>
                  ) : null}
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Vehicle</p>
                  <p className="font-medium">{detailBooking.vehicle}</p>
                </div>
              </div>

              <div className="rounded-lg border p-3">
                <p className="text-xs font-medium text-muted-foreground">Meeting Instructions</p>
                <p className="mt-1">
                  {detailBooking.meetingInstructions ||
                    'Arrive 5 minutes before departure at the listed pickup landmark.'}
                </p>
              </div>
            </div>
          )}

          <DialogFooter className="flex flex-wrap gap-2 sm:justify-between">
            {detailBooking && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-destructive hover:text-destructive"
                onClick={() => setReportTarget(detailBooking)}
              >
                <Flag className="mr-1.5 h-3.5 w-3.5" />
                Report a Problem
              </Button>
            )}
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setDetailBooking(null)}>
                Close
              </Button>
              {detailBooking?.status === 'Confirmed' && (
                <Button
                  variant="destructive"
                  onClick={() => {
                    const target = detailBooking;
                    setCancelTarget(target);
                    setCancelReason('');
                  }}
                >
                  Cancel Booking
                </Button>
              )}
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ReportProblemDialog
        open={!!reportTarget}
        onOpenChange={(o) => !o && setReportTarget(null)}
        bookingId={reportTarget?.bookingId || reportTarget?.id}
        rideId={reportTarget?.rideId}
        contextLabel={
          reportTarget
            ? `Report issue with ${reportTarget.bookingReference} (${reportTarget.pickup} → ${reportTarget.dropoff})`
            : ''
        }
      />

      {/* Cancel Booking Reason Dialog */}
      <Dialog open={!!cancelTarget} onOpenChange={(o) => !o && setCancelTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel Booking {cancelTarget?.bookingReference}</DialogTitle>
            <DialogDescription>
              Cancelling restores {cancelTarget?.seatsBooked} seat(s) to this ride and notifies the driver.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submitCancel} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="cancel-reason">Cancellation Reason *</Label>
              <Textarea
                id="cancel-reason"
                rows={3}
                placeholder="e.g., Schedule changed, taking an earlier commute..."
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCancelTarget(null)}>
                Keep Booking
              </Button>
              <Button type="submit" variant="destructive" disabled={cancelling}>
                {cancelling ? 'Cancelling...' : 'Confirm Cancellation'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default MyBookings;
