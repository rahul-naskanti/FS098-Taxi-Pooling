import React, { useState, useEffect } from 'react';
import { Clock, Eye, Search, Ticket } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { adminService } from '@/services/adminService';

function AdminRides() {
  const [rides, setRides] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [bookingStatus, setBookingStatus] = useState('all');
  const [filter, setFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRides, setTotalRides] = useState(0);
  const [selectedRide, setSelectedRide] = useState(null);

  const fetchRides = async () => {
    setIsLoading(true);
    try {
      const res = await adminService.getRides({
        page,
        limit: 10,
        search,
        status: status === 'all' ? '' : status,
        bookingStatus: bookingStatus === 'all' ? '' : bookingStatus,
        filter: filter === 'all' ? '' : filter,
        sortBy,
      });
      if (res.success) {
        setRides(res.rides);
        setTotalPages(res.totalPages);
        setTotalRides(res.totalRides);
      }
    } catch (err) {
      console.error('Error fetching rides logs:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchRides();
  }, [page, status, bookingStatus, filter, sortBy]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchRides();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Ride Pools Ledger</h2>
          <p className="text-sm text-muted-foreground">
            Audit ride details, linked passenger bookings, seat counts, and timestamped status history.
          </p>
        </div>
        <Badge variant="secondary">{totalRides} Total Ride Runs</Badge>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <form onSubmit={handleSearchSubmit} className="relative flex max-w-xs flex-1 gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search pickup or drop-off..."
              className="pl-9"
            />
          </div>
          <Button type="submit" variant="outline" size="sm">
            Search
          </Button>
        </form>

        <Select
          value={sortBy}
          onValueChange={(v) => {
            setSortBy(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="newest">Sort: Creation Date</SelectItem>
            <SelectItem value="revenue">Sort: Estimated Fare</SelectItem>
            <SelectItem value="passengers">Sort: Booked Seats</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={status}
          onValueChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-36">
            <SelectValue placeholder="Ride Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Ride: All</SelectItem>
            <SelectItem value="active">Ride: Active</SelectItem>
            <SelectItem value="in_progress">Ride: In Progress</SelectItem>
            <SelectItem value="completed">Ride: Completed</SelectItem>
            <SelectItem value="cancelled">Ride: Cancelled</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={bookingStatus}
          onValueChange={(v) => {
            setBookingStatus(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Booking Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Bookings: All</SelectItem>
            <SelectItem value="active">Has Confirmed</SelectItem>
            <SelectItem value="completed">Has Completed</SelectItem>
            <SelectItem value="cancelled">Has Cancelled</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={filter}
          onValueChange={(v) => {
            setFilter(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Seats</SelectItem>
            <SelectItem value="full">Full Pools Only</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent className="overflow-x-auto p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Driver & Vehicle</TableHead>
                <TableHead>Route</TableHead>
                <TableHead>Departure</TableHead>
                <TableHead>Seats</TableHead>
                <TableHead>Bookings</TableHead>
                <TableHead>Est. Fare / Collected</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Ledger</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                    Loading rides...
                  </TableCell>
                </TableRow>
              ) : rides.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                    No rides match your filter.
                  </TableCell>
                </TableRow>
              ) : (
                rides.map((r) => (
                  <TableRow key={r._id}>
                    <TableCell>
                      {r.driver ? (
                        <>
                          <p className="font-medium">{r.driver.fullName}</p>
                          <p className="text-xs text-muted-foreground">
                            {r.driver.vehicleName || r.vehicleType} ({r.driver.vehicleNumber || 'N/A'})
                          </p>
                        </>
                      ) : (
                        <span className="text-xs italic text-muted-foreground">
                          Deleted Driver Account
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      {r.pickupLocation} → {r.dropLocation}
                    </TableCell>
                    <TableCell>
                      {r.departureDate || 'N/A'} · {r.departureTime || 'N/A'}
                    </TableCell>
                    <TableCell>
                      {r.bookedSeats ?? r.passengersCount ?? 0} booked · {r.availableSeats ?? 0} left
                    </TableCell>
                    <TableCell>
                      {(r.linkedBookings || []).length} record(s)
                    </TableCell>
                    <TableCell>
                      <p className="font-semibold">Est. ₹{r.estimatedGrossFare ?? r.grossRevenue ?? 0}</p>
                      <p className="text-xs text-muted-foreground">
                        Collected: ₹{r.collectedPayment ?? 0}
                      </p>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          r.status === 'cancelled'
                            ? 'destructive'
                            : r.status === 'completed'
                              ? 'secondary'
                              : 'default'
                        }
                        className="capitalize"
                      >
                        {r.status === 'in_progress' ? 'In Progress' : r.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm" onClick={() => setSelectedRide(r)}>
                        <Eye className="mr-1 h-3.5 w-3.5" />
                        Inspect
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          Page {page} of {Math.max(1, totalPages)} ({totalRides} rides)
        </span>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Previous
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            Next
          </Button>
        </div>
      </div>

      {/* Ledger Detail Dialog */}
      <Dialog open={!!selectedRide} onOpenChange={(o) => !o && setSelectedRide(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Ride Ledger · {selectedRide?.pickupLocation} → {selectedRide?.dropLocation}
            </DialogTitle>
            <DialogDescription>
              {selectedRide?.driver?.fullName || 'Driver'} · {selectedRide?.departureDate} at{' '}
              {selectedRide?.departureTime} · ₹{selectedRide?.pricePerSeat}/seat
            </DialogDescription>
          </DialogHeader>

          {selectedRide && (
            <div className="space-y-5 text-sm">
              <div className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/40 p-3 sm:grid-cols-4">
                <div>
                  <p className="text-xs text-muted-foreground">Status</p>
                  <p className="font-semibold capitalize">{selectedRide.status}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Seats</p>
                  <p className="font-semibold">
                    {selectedRide.bookedSeats || 0} booked / {selectedRide.availableSeats || 0} left
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Estimated Fare</p>
                  <p className="font-semibold">₹{selectedRide.estimatedGrossFare || 0}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Collected Payment</p>
                  <p className="font-semibold">₹{selectedRide.collectedPayment || 0}</p>
                </div>
              </div>

              {selectedRide.cancellationReason ? (
                <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3">
                  <p className="text-xs font-semibold text-destructive">Ride Cancellation Reason</p>
                  <p className="mt-1">{selectedRide.cancellationReason}</p>
                </div>
              ) : null}

              <div className="space-y-2">
                <p className="font-semibold">Linked Bookings ({(selectedRide.linkedBookings || []).length})</p>
                {(selectedRide.linkedBookings || []).length === 0 ? (
                  <p className="text-xs text-muted-foreground">No bookings linked to this ride.</p>
                ) : (
                  <div className="space-y-2">
                    {selectedRide.linkedBookings.map((b) => (
                      <div key={b._id} className="rounded-lg border p-3 text-xs space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold flex items-center gap-1.5">
                            <Ticket className="h-3.5 w-3.5 text-primary" />
                            {b.bookingReference} · {b.passengerName}
                          </span>
                          <Badge
                            variant={b.bookingStatus === 'cancelled' ? 'destructive' : 'secondary'}
                            className="capitalize"
                          >
                            {b.bookingStatus}
                          </Badge>
                        </div>
                        <p className="text-muted-foreground">
                          {b.seatsBooked} seat(s) · Est. ₹{b.totalFare} · Payment: {b.paymentStatus} ·{' '}
                          {b.bookedAt ? new Date(b.bookedAt).toLocaleString() : ''}
                        </p>
                        {b.cancellationReason ? (
                          <p className="text-destructive">Reason: {b.cancellationReason}</p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <p className="font-semibold flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-muted-foreground" />
                  Status History
                </p>
                {(selectedRide.statusHistory || []).length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Created {selectedRide.createdAt ? new Date(selectedRide.createdAt).toLocaleString() : 'N/A'}
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {selectedRide.statusHistory.map((h, i) => (
                      <div key={i} className="flex items-center justify-between rounded bg-muted/40 px-3 py-1.5 text-xs">
                        <span>
                          <strong className="capitalize">{h.status}</strong> ({h.actorRole})
                          {h.reason ? ` — ${h.reason}` : ''}
                        </span>
                        <span className="text-muted-foreground">
                          {h.timestamp ? new Date(h.timestamp).toLocaleString() : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedRide(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default AdminRides;
