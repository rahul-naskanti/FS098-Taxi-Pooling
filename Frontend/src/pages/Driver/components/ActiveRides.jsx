import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  Flag,
  Loader2,
  Phone,
  Play,
  Plus,
  RefreshCw,
  Ticket,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ReportProblemDialog } from '@/components/common/ReportProblemDialog';
import RideHistory from './RideHistory.jsx';

function BookedPassengersContent({
  ride,
  bookings = [],
  isLoadingManifest = false,
  manifestError = '',
  onRetry,
  onCancelBooking,
}) {
  if (isLoadingManifest && bookings.length === 0) {
    return (
      <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span>Loading booked passengers...</span>
      </div>
    );
  }

  if (manifestError) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
          <span>{manifestError}</span>
          {onRetry && (
            <Button size="sm" variant="outline" onClick={onRetry}>
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              Retry
            </Button>
          )}
        </AlertDescription>
      </Alert>
    );
  }

  if (bookings.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
        No passengers booked yet
      </div>
    );
  }

  const canCancelBookings =
    Boolean(onCancelBooking) &&
    ride?.rawStatus !== 'completed' &&
    ride?.rawStatus !== 'cancelled';

  return (
    <div className="space-y-3">
      {bookings.map((entry) => {
        const isActive = entry.bookingStatus === 'active';
        return (
          <div
            key={entry.bookingId || `${entry.passengerId}-${entry.bookingReference}`}
            className="flex flex-wrap items-start justify-between gap-3 rounded-lg border bg-card p-3.5"
          >
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{entry.passengerName || 'Passenger'}</span>
                <Badge variant={isActive ? 'default' : 'secondary'}>
                  {isActive ? 'Confirmed' : entry.bookingStatus || 'Cancelled'}
                </Badge>
                {entry.bookingReference && (
                  <Badge variant="outline" className="gap-1 font-mono text-xs">
                    <Ticket className="h-3 w-3" />
                    {entry.bookingReference}
                  </Badge>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" />
                  {entry.seatsBooked} {entry.seatsBooked === 1 ? 'seat' : 'seats'}
                  {entry.totalFare != null ? ` · ₹${entry.totalFare}` : ''}
                </span>
                {isActive && entry.passengerPhone && (
                  <span className="flex items-center gap-1 font-medium text-foreground">
                    <Phone className="h-3.5 w-3.5" />
                    {entry.passengerPhone}
                  </span>
                )}
                {isActive && entry.passengerCompany && (
                  <span>{entry.passengerCompany}</span>
                )}
              </div>

              {!isActive && entry.cancellationReason && (
                <p className="text-xs text-destructive">Reason: {entry.cancellationReason}</p>
              )}
            </div>

            {isActive && canCancelBookings && (
              <Button
                size="sm"
                variant="outline"
                className="text-destructive hover:text-destructive"
                onClick={() => onCancelBooking(entry, ride)}
              >
                <X className="mr-1 h-3.5 w-3.5" />
                Cancel Booking
              </Button>
            )}
          </div>
        );
      })}
    </div>
  );
}

function RidePoolCard({
  ride,
  bookedCount = 0,
  onOpenPassengers,
  onStart,
  onComplete,
  onOpenCancel,
  onDuplicate,
  onReport,
}) {
  const remaining = Math.max(0, ride.seats || 0);
  const totalSeats = ride.totalSeats ?? remaining + (ride.bookedSeats || 0);
  const occupancy = totalSeats > 0 ? Math.min(100, Math.round((ride.bookedSeats / totalSeats) * 100)) : 0;

  return (
    <Card>
      <CardContent className="space-y-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-semibold">
                {ride.pickup} → {ride.dropoff}
              </h3>
              <Badge variant={ride.rawStatus === 'in_progress' ? 'default' : 'secondary'}>
                {ride.rawStatus === 'in_progress' ? 'In Progress' : 'Upcoming'}
              </Badge>
            </div>
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <Calendar className="h-3.5 w-3.5" />
              {ride.date} at {ride.time} · ₹{ride.price} / seat · {ride.vehicle}
            </p>
            {ride.notes ? (
              <p className="text-xs text-muted-foreground">Notes: {ride.notes}</p>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => onOpenPassengers(ride)}
            >
              <Users className="mr-1.5 h-3.5 w-3.5" />
              Booked Passengers ({bookedCount})
            </Button>

            {ride.rawStatus === 'active' && (
              <Button size="sm" variant="outline" onClick={() => onStart(ride.id)}>
                <Play className="mr-1.5 h-3.5 w-3.5" />
                Start Trip
              </Button>
            )}

            {(ride.rawStatus === 'active' || ride.rawStatus === 'in_progress') && (
              <Button size="sm" onClick={() => onComplete(ride.id)}>
                <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                Complete Trip
              </Button>
            )}

            <Button
              size="sm"
              variant="outline"
              className="text-destructive hover:text-destructive"
              onClick={() => onOpenCancel(ride)}
            >
              <XCircle className="mr-1.5 h-3.5 w-3.5" />
              Cancel
            </Button>

            {onDuplicate && (
              <Button size="sm" variant="ghost" onClick={() => onDuplicate(ride)}>
                <Copy className="mr-1.5 h-3.5 w-3.5" />
                Duplicate
              </Button>
            )}

            <Button size="sm" variant="ghost" onClick={() => onReport(ride)}>
              <Flag className="mr-1.5 h-3.5 w-3.5" />
              Report
            </Button>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <Users className="h-3.5 w-3.5" />
              Seat occupancy: {ride.bookedSeats} / {totalSeats} seats booked ({remaining} remaining)
            </span>
            <span>{occupancy}%</span>
          </div>
          <Progress value={occupancy} />
        </div>
      </CardContent>
    </Card>
  );
}

function ActiveRides({
  allRides = [],
  historyList = [],
  manifestEntries = [],
  activeTab = 'upcoming',
  onTabChange,
  isRequestsMode = false,
  selectedRideId = '',
  onSelectRideId,
  autoOpenPassengersDialog = false,
  onClearSelectedRideId,
  isLoadingRides = false,
  ridesError = '',
  isLoadingManifest = false,
  manifestError = '',
  onRetry,
  isVerifiedDriver = true,
  verificationStatus = 'verified',
  rejectionReason = '',
  handleStartRide,
  handleCompleteRide,
  handleCancelRide,
  handleDuplicateRide,
  handleRemovePassenger,
}) {
  const [passengersDialogRideId, setPassengersDialogRideId] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [removeTarget, setRemoveTarget] = useState(null);
  const [removeReason, setRemoveReason] = useState('');
  const [removing, setRemoving] = useState(false);
  const [reportTarget, setReportTarget] = useState(null);

  const upcomingRides = allRides.filter((r) => r.rawStatus === 'active');
  const inProgressRides = allRides.filter((r) => r.rawStatus === 'in_progress');

  useEffect(() => {
    if (autoOpenPassengersDialog && selectedRideId && allRides.length > 0) {
      const exists = allRides.some((r) => String(r.id) === String(selectedRideId));
      if (exists) {
        setPassengersDialogRideId(String(selectedRideId));
      }
    }
  }, [autoOpenPassengersDialog, selectedRideId, allRides]);

  const getRideBookings = (ride) => {
    if (!ride) return [];
    const fromManifest = manifestEntries.filter((entry) => String(entry.rideId) === String(ride.id));
    const list =
      fromManifest.length > 0 || manifestError
        ? fromManifest
        : Array.isArray(ride.manifest)
          ? ride.manifest.map((entry) => ({
              ...entry,
              rideId: ride.id,
              pickupLocation: ride.pickup,
              dropLocation: ride.dropoff,
              departureDate: ride.date,
              departureTime: ride.time,
            }))
          : [];

    return [...list].sort((a, b) => {
      if (a.bookingStatus === b.bookingStatus) return 0;
      return a.bookingStatus === 'active' ? -1 : 1;
    });
  };

  const getActiveBookingCount = (ride) =>
    getRideBookings(ride).filter((entry) => entry.bookingStatus === 'active').length;

  const selectedRide = selectedRideId
    ? allRides.find((r) => String(r.id) === String(selectedRideId)) || null
    : null;

  const passengersDialogRide = passengersDialogRideId
    ? allRides.find((r) => String(r.id) === String(passengersDialogRideId)) || null
    : null;

  const openPassengersDialog = (ride) => {
    setPassengersDialogRideId(String(ride.id));
  };

  const closePassengersDialog = () => {
    setPassengersDialogRideId(null);
    if (autoOpenPassengersDialog && onClearSelectedRideId) {
      onClearSelectedRideId();
    }
  };

  const submitCancel = async (e) => {
    e.preventDefault();
    if (!cancelTarget || !cancelReason.trim()) return;
    setCancelling(true);
    const ok = await handleCancelRide(cancelTarget.id, cancelReason.trim());
    setCancelling(false);
    if (ok) {
      setCancelTarget(null);
      setCancelReason('');
    }
  };

  const submitRemovePassenger = async (e) => {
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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">My Rides</h2>
          <p className="text-sm text-muted-foreground">
            Manage upcoming ride pools, trips in progress, ride history, and booked passengers.
          </p>
        </div>
        <Button asChild>
          <Link to="/driver/create-ride">
            <Plus className="mr-2 h-4 w-4" />
            Publish Ride
          </Link>
        </Button>
      </div>

      {!isVerifiedDriver && (
        <Alert
          variant={verificationStatus === 'rejected' ? 'destructive' : 'default'}
          className={
            verificationStatus === 'rejected'
              ? ''
              : 'border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200'
          }
        >
          {verificationStatus === 'rejected' ? (
            <AlertCircle className="h-4 w-4" />
          ) : (
            <Clock className="h-4 w-4" />
          )}
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>
              {verificationStatus === 'rejected'
                ? rejectionReason ||
                  'Verification rejected. Update your driver documents before publishing new rides.'
                : 'Account pending verification. You can manage existing rides here, and publish new rides once verified.'}
            </span>
            <Button
              asChild
              size="sm"
              variant={verificationStatus === 'rejected' ? 'destructive' : 'outline'}
            >
              <Link to="/driver/profile">Profile &amp; Verification</Link>
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {ridesError && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>{ridesError}</span>
            {onRetry && (
              <Button size="sm" variant="outline" onClick={onRetry}>
                <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                Retry
              </Button>
            )}
          </AlertDescription>
        </Alert>
      )}

      {isRequestsMode && (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0 pb-3">
            <div>
              <CardTitle className="text-base">Booked Passengers by Ride</CardTitle>
              <p className="text-xs text-muted-foreground">
                Select a ride to inspect confirmed bookings, ticket references, and passenger seats.
              </p>
            </div>
            {allRides.length > 0 && (
              <div className="w-full sm:w-80">
                <Select
                  value={selectedRideId ? String(selectedRideId) : ''}
                  onValueChange={(value) => onSelectRideId && onSelectRideId(value)}
                >
                  <SelectTrigger aria-label="Select ride to view booked passengers">
                    <SelectValue placeholder="Choose a ride..." />
                  </SelectTrigger>
                  <SelectContent>
                    {allRides.map((ride) => {
                      const rideTotalSeats =
                        ride.totalSeats ?? (ride.bookedSeats || 0) + (ride.seats || 0);
                      return (
                        <SelectItem key={ride.id} value={String(ride.id)}>
                          {ride.pickup} → {ride.dropoff} ({ride.date} · {ride.bookedSeats}/
                          {rideTotalSeats} seats)
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>
            )}
          </CardHeader>
          <CardContent>
            {isLoadingRides && allRides.length === 0 ? (
              <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Loading rides...</span>
              </div>
            ) : allRides.length === 0 ? (
              <p className="text-sm text-muted-foreground">No rides published yet.</p>
            ) : !selectedRideId ? (
              <p className="text-sm text-muted-foreground">
                Select a ride above or click <strong>Booked Passengers</strong> on any ride below.
              </p>
            ) : !selectedRide ? (
              <p className="text-sm text-muted-foreground">
                The selected ride could not be found. Choose another ride from the dropdown above.
              </p>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/40 px-3 py-2 text-xs">
                  <span className="font-medium text-foreground">
                    {selectedRide.pickup} → {selectedRide.dropoff} · {selectedRide.date} at{' '}
                    {selectedRide.time}
                  </span>
                  <span className="text-muted-foreground">
                    {selectedRide.bookedSeats} /{' '}
                    {selectedRide.totalSeats ??
                      (selectedRide.bookedSeats || 0) + (selectedRide.seats || 0)}{' '}
                    seats booked
                  </span>
                </div>
                <BookedPassengersContent
                  ride={selectedRide}
                  bookings={getRideBookings(selectedRide)}
                  isLoadingManifest={isLoadingManifest}
                  manifestError={manifestError}
                  onRetry={onRetry}
                  onCancelBooking={(entry, rideObj) =>
                    setRemoveTarget({ ...entry, rideId: rideObj.id })
                  }
                />
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Tabs value={activeTab} onValueChange={onTabChange} className="space-y-4">
        <TabsList className="grid w-full max-w-md grid-cols-3">
          <TabsTrigger value="upcoming">Upcoming ({upcomingRides.length})</TabsTrigger>
          <TabsTrigger value="in_progress">In Progress ({inProgressRides.length})</TabsTrigger>
          <TabsTrigger value="history">History ({historyList.length})</TabsTrigger>
        </TabsList>

        {isLoadingRides && allRides.length === 0 ? (
          <Card>
            <CardContent className="flex items-center justify-center gap-2 p-8 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Loading your rides...</span>
            </CardContent>
          </Card>
        ) : (
          <>
            <TabsContent value="upcoming" className="space-y-4">
              {upcomingRides.length === 0 ? (
                <Card>
                  <CardContent className="flex flex-col items-center justify-center gap-3 p-8 text-center">
                    <p className="text-sm text-muted-foreground">
                      No upcoming rides scheduled right now.
                    </p>
                    <Button asChild size="sm">
                      <Link to="/driver/create-ride">
                        <Plus className="mr-1.5 h-3.5 w-3.5" />
                        Publish Ride
                      </Link>
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-4">
                  {upcomingRides.map((ride) => (
                    <RidePoolCard
                      key={ride.id}
                      ride={ride}
                      bookedCount={getActiveBookingCount(ride)}
                      onOpenPassengers={openPassengersDialog}
                      onStart={handleStartRide}
                      onComplete={handleCompleteRide}
                      onOpenCancel={setCancelTarget}
                      onDuplicate={handleDuplicateRide}
                      onReport={setReportTarget}
                    />
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="in_progress" className="space-y-4">
              {inProgressRides.length === 0 ? (
                <Card>
                  <CardContent className="p-8 text-center text-sm text-muted-foreground">
                    No trips currently in progress. Start an upcoming ride when you depart.
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-4">
                  {inProgressRides.map((ride) => (
                    <RidePoolCard
                      key={ride.id}
                      ride={ride}
                      bookedCount={getActiveBookingCount(ride)}
                      onOpenPassengers={openPassengersDialog}
                      onStart={handleStartRide}
                      onComplete={handleCompleteRide}
                      onOpenCancel={setCancelTarget}
                      onDuplicate={handleDuplicateRide}
                      onReport={setReportTarget}
                    />
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="history">
              <RideHistory
                historyList={historyList}
                handleDuplicateRide={handleDuplicateRide}
                onViewPassengers={(item) => {
                  const matched =
                    allRides.find((r) => String(r.id) === String(item.id)) || item;
                  openPassengersDialog(matched);
                }}
                embedded
              />
            </TabsContent>
          </>
        )}
      </Tabs>

      <Dialog
        open={Boolean(passengersDialogRide)}
        onOpenChange={(open) => !open && closePassengersDialog()}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Booked Passengers</DialogTitle>
            <DialogDescription>
              {passengersDialogRide
                ? `${passengersDialogRide.pickup} → ${passengersDialogRide.dropoff} · ${passengersDialogRide.date} at ${passengersDialogRide.time}`
                : 'Ride passenger manifest'}
            </DialogDescription>
          </DialogHeader>

          {passengersDialogRide && (
            <BookedPassengersContent
              ride={passengersDialogRide}
              bookings={getRideBookings(passengersDialogRide)}
              isLoadingManifest={isLoadingManifest}
              manifestError={manifestError}
              onRetry={onRetry}
              onCancelBooking={(entry, rideObj) =>
                setRemoveTarget({ ...entry, rideId: rideObj.id })
              }
            />
          )}

          <DialogFooter>
            <Button variant="outline" onClick={closePassengersDialog}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(cancelTarget)} onOpenChange={(o) => !o && setCancelTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel Ride Pool</DialogTitle>
            <DialogDescription>
              {cancelTarget
                ? `Cancelling ${cancelTarget.pickup} → ${cancelTarget.dropoff} notifies all booked passengers.`
                : ''}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submitCancel} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="cancel-ride-reason">Reason for cancellation</Label>
              <Textarea
                id="cancel-ride-reason"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="e.g., Vehicle maintenance issue, rescheduled shift..."
                required
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCancelTarget(null)}>
                Keep Ride
              </Button>
              <Button type="submit" variant="destructive" disabled={cancelling || !cancelReason.trim()}>
                {cancelling ? 'Cancelling...' : 'Confirm Cancellation'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(removeTarget)} onOpenChange={(o) => !o && setRemoveTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel Passenger Booking</DialogTitle>
            <DialogDescription>
              {removeTarget
                ? `Remove ${removeTarget.passengerName} (${removeTarget.bookingReference}) and restore ${removeTarget.seatsBooked} seat(s) back to the ride.`
                : ''}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submitRemovePassenger} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="remove-pax-reason">Reason</Label>
              <Textarea
                id="remove-pax-reason"
                value={removeReason}
                onChange={(e) => setRemoveReason(e.target.value)}
                placeholder="e.g., Passenger no-show at pickup gate, route schedule adjustment..."
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRemoveTarget(null)}>
                Keep Booking
              </Button>
              <Button type="submit" variant="destructive" disabled={removing}>
                {removing ? 'Cancelling...' : 'Cancel Booking'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ReportProblemDialog
        open={Boolean(reportTarget)}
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
