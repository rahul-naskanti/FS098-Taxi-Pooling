import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  Car,
  Eye,
  Flag,
  Loader2,
  Phone,
  RefreshCw,
  Search,
  Ticket,
  User,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
import { classifyPassengerBooking } from '../utils/tripStatus';
import RideHistory from './RideHistory.jsx';

function TripCard({ booking, onOpenDetails, onRequestCancel }) {
  const b = booking;
  return (
    <Card>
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
              {b.seatsBooked} {b.seatsBooked === 1 ? 'seat' : 'seats'} reserved (₹{b.farePerSeat}
              /seat)
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
          <div>
            <span className="text-lg font-bold">₹{b.totalFare}</span>
            <span className="ml-1.5 text-xs text-muted-foreground">total fare</span>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => onOpenDetails(b)}>
              <Eye className="mr-1.5 h-3.5 w-3.5" />
              Ticket
            </Button>
            {b.canCancel && (
              <Button
                variant="ghost"
                size="sm"
                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => onRequestCancel(b)}
              >
                Cancel
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function MyBookings({
  allBookings = [],
  upcomingTrips = [],
  inProgressTrips = [],
  historyList = [],
  activeTab = 'upcoming',
  onTabChange,
  isLoadingBookings = false,
  bookingsError = '',
  onRefresh,
  handleCancelBooking,
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [detailBooking, setDetailBooking] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const lastAutoOpenedIdRef = useRef('');

  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const [reportTarget, setReportTarget] = useState(null);

  const mergeDetailedBooking = (base, serverBooking) => {
    const merged = {
      ...(base || {}),
      ...serverBooking,
      id: serverBooking.bookingId || serverBooking._id || base?.id,
      bookingId: serverBooking.bookingId || serverBooking._id || base?.bookingId,
      bookingReference:
        serverBooking.bookingReference ||
        base?.bookingReference ||
        `TP-${String(serverBooking._id || '').slice(-6).toUpperCase()}`,
      driverName: serverBooking.driver?.fullName || base?.driverName || 'Assigned Driver',
      driverPhone: serverBooking.driver?.phone || base?.driverPhone || '',
      vehicle:
        serverBooking.vehicleName || serverBooking.driver?.vehicleName
          ? `${serverBooking.vehicleName || serverBooking.driver.vehicleName}${
              serverBooking.vehicleNumber || serverBooking.driver?.vehicleNumber
                ? ` (${serverBooking.vehicleNumber || serverBooking.driver.vehicleNumber})`
                : ''
            }`
          : base?.vehicle || serverBooking.vehicleType || 'Shared Ride',
      pickup: serverBooking.pickupLocation || base?.pickup || '',
      dropoff: serverBooking.dropLocation || base?.dropoff || '',
      departureDate: serverBooking.departureDate || base?.departureDate || '',
      departureTime: serverBooking.departureTime || base?.departureTime || '',
      departureAt: serverBooking.departureAt || base?.departureAt || null,
      time:
        base?.time ||
        `${serverBooking.departureTime || ''}${
          serverBooking.departureDate ? ` (${serverBooking.departureDate})` : ''
        }`,
      rawStatus: serverBooking.bookingStatus || serverBooking.status || base?.rawStatus || 'active',
      rideStatus: serverBooking.rideStatus || base?.rideStatus || 'active',
      totalFare: serverBooking.totalFare ?? base?.totalFare ?? 0,
      farePerSeat: serverBooking.farePerSeat ?? base?.farePerSeat ?? 0,
      seatsBooked: serverBooking.seatsBooked ?? base?.seatsBooked ?? 1,
      meetingInstructions: serverBooking.meetingInstructions || base?.meetingInstructions || '',
      cancellationReason: serverBooking.cancellationReason || base?.cancellationReason || '',
      hasReview: Boolean(base?.hasReview || serverBooking.hasReview || serverBooking.review),
      review: base?.review || serverBooking.review || null,
    };

    const classification = classifyPassengerBooking(merged);
    return {
      ...merged,
      status: classification.displayStatus,
      tripBucket: classification.tripBucket,
      canCancel: classification.canCancel,
      canReview: classification.canReview,
      isPastPending: classification.isPastPending,
    };
  };

  const openDetailModal = async (booking) => {
    setDetailBooking(booking);
    setLoadingDetail(true);
    try {
      const res = await rideService.getBookingById(booking.bookingId || booking.id);
      if (res.success && res.booking) {
        setDetailBooking(mergeDetailedBooking(booking, res.booking));
      }
    } catch (err) {
      toast.error(err.message || 'Could not load full booking details');
    } finally {
      setLoadingDetail(false);
    }
  };

  const openDetailById = async (bookingId) => {
    setLoadingDetail(true);
    try {
      const res = await rideService.getBookingById(bookingId);
      if (res.success && res.booking) {
        const detailed = mergeDetailedBooking(null, res.booking);
        setDetailBooking(detailed);
        if (onTabChange && detailed.tripBucket !== activeTab) {
          onTabChange(detailed.tripBucket, { preserveBookingId: true });
        }
      }
    } catch (err) {
      toast.error(err.message || 'Could not load booking details');
    } finally {
      setLoadingDetail(false);
    }
  };

  useEffect(() => {
    const queryBookingId = searchParams.get('bookingId');
    if (!queryBookingId) {
      lastAutoOpenedIdRef.current = '';
      return;
    }
    if (lastAutoOpenedIdRef.current === queryBookingId) {
      return;
    }

    const match = allBookings.find(
      (b) => String(b.id) === queryBookingId || String(b.bookingId) === queryBookingId
    );
    if (match) {
      lastAutoOpenedIdRef.current = queryBookingId;
      openDetailModal(match);
    } else if (!isLoadingBookings) {
      lastAutoOpenedIdRef.current = queryBookingId;
      openDetailById(queryBookingId);
    }
  }, [searchParams, allBookings, isLoadingBookings]);

  const closeDetailModal = () => {
    setDetailBooking(null);
    if (searchParams.get('bookingId')) {
      const next = new URLSearchParams(searchParams);
      next.delete('bookingId');
      setSearchParams(next, { replace: true });
    }
  };

  const submitCancel = async (e) => {
    e.preventDefault();
    if (!cancelTarget) return;
    setCancelling(true);
    const ok = await handleCancelBooking(cancelTarget.bookingId || cancelTarget.id, cancelReason);
    setCancelling(false);
    if (ok) {
      setCancelTarget(null);
      setCancelReason('');
      if (
        detailBooking &&
        (detailBooking.id === cancelTarget.id || detailBooking.bookingId === cancelTarget.bookingId)
      ) {
        closeDetailModal();
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">My Trips</h2>
          <p className="text-sm text-muted-foreground">
            Track upcoming reservations, active rides in progress, and past trip history.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link to="/passenger/find-rides">
            <Search className="mr-1.5 h-4 w-4" />
            Find Rides
          </Link>
        </Button>
      </div>

      {bookingsError && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>{bookingsError}</span>
            {onRefresh && (
              <Button size="sm" variant="outline" onClick={onRefresh}>
                <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                Retry
              </Button>
            )}
          </AlertDescription>
        </Alert>
      )}

      <Tabs value={activeTab} onValueChange={onTabChange} className="space-y-4">
        <TabsList className="grid w-full max-w-md grid-cols-3">
          <TabsTrigger value="upcoming">Upcoming ({upcomingTrips.length})</TabsTrigger>
          <TabsTrigger value="in_progress">In Progress ({inProgressTrips.length})</TabsTrigger>
          <TabsTrigger value="history">History ({historyList.length})</TabsTrigger>
        </TabsList>

        {isLoadingBookings && allBookings.length === 0 ? (
          <Card>
            <CardContent className="flex items-center justify-center gap-2 p-8 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Loading your trips...</span>
            </CardContent>
          </Card>
        ) : (
          <>
            <TabsContent value="upcoming">
              {upcomingTrips.length === 0 ? (
                <Card>
                  <CardContent className="flex flex-col items-center gap-3 p-10 text-center">
                    <p className="text-sm text-muted-foreground">
                      You don&apos;t have any upcoming bookings right now.
                    </p>
                    <Button asChild>
                      <Link to="/passenger/find-rides">Find a Ride Pool</Link>
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {upcomingTrips.map((b) => (
                    <TripCard
                      key={b.id}
                      booking={b}
                      onOpenDetails={openDetailModal}
                      onRequestCancel={(target) => {
                        setCancelTarget(target);
                        setCancelReason('');
                      }}
                    />
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="in_progress">
              {inProgressTrips.length === 0 ? (
                <Card>
                  <CardContent className="p-10 text-center text-sm text-muted-foreground">
                    No rides are currently in progress. Rides appear here once your driver starts the trip.
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {inProgressTrips.map((b) => (
                    <TripCard
                      key={b.id}
                      booking={b}
                      onOpenDetails={openDetailModal}
                      onRequestCancel={(target) => {
                        setCancelTarget(target);
                        setCancelReason('');
                      }}
                    />
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="history">
              <RideHistory
                historyList={historyList}
                onRefresh={onRefresh}
                embedded
                onViewBooking={openDetailModal}
                onCancelBooking={(target) => {
                  setCancelTarget(target);
                  setCancelReason('');
                }}
              />
            </TabsContent>
          </>
        )}
      </Tabs>

      {/* Booking Detail / Ticket Dialog */}
      <Dialog open={!!detailBooking} onOpenChange={(o) => !o && closeDetailModal()}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex flex-wrap items-center gap-2">
              <Ticket className="h-5 w-5 text-primary" />
              <span>Booking Ticket · {detailBooking?.bookingReference}</span>
              {detailBooking?.status && (
                <Badge
                  variant={
                    detailBooking.status === 'Cancelled'
                      ? 'destructive'
                      : detailBooking.status === 'Status pending'
                        ? 'outline'
                        : detailBooking.status === 'Confirmed'
                          ? 'default'
                          : 'secondary'
                  }
                  className={
                    detailBooking.status === 'Status pending'
                      ? 'border-amber-500/50 bg-amber-500/10 text-amber-800 dark:text-amber-200'
                      : ''
                  }
                >
                  {detailBooking.status}
                </Badge>
              )}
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

              {detailBooking.isPastPending && (
                <Alert className="border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    The scheduled departure time has passed and the final trip outcome is still{' '}
                    <strong>Status pending</strong> on the server. Cancellation rules remain unchanged
                    until the ride is started, completed, or cancelled.
                  </AlertDescription>
                </Alert>
              )}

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

              {detailBooking.cancellationReason ? (
                <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3">
                  <p className="text-xs font-medium text-destructive">Cancellation Reason</p>
                  <p className="mt-1">{detailBooking.cancellationReason}</p>
                </div>
              ) : null}

              {detailBooking.review ? (
                <div className="rounded-lg border bg-muted/30 p-3">
                  <p className="text-xs font-semibold">
                    Your Rating: {detailBooking.review.rating}/5 ★
                  </p>
                  {detailBooking.review.review ? (
                    <p className="mt-1 text-muted-foreground">{detailBooking.review.review}</p>
                  ) : null}
                </div>
              ) : null}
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
              <Button variant="outline" onClick={closeDetailModal}>
                Close
              </Button>
              {detailBooking?.canCancel && (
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
