import React, { useState, useEffect } from 'react';
import { Search } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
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
  const [filter, setFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRides, setTotalRides] = useState(0);

  const fetchRides = async () => {
    setIsLoading(true);
    try {
      const res = await adminService.getRides({
        page,
        limit: 10,
        search,
        status: status === 'all' ? '' : status,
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
  }, [page, status, filter, sortBy]);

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
            View and audit all taxi pooling runs, routes, matches, and transactions.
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
          <SelectTrigger className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="newest">Sort: Creation Date</SelectItem>
            <SelectItem value="revenue">Sort: Gross Value</SelectItem>
            <SelectItem value="passengers">Sort: Passengers</SelectItem>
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
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={filter}
          onValueChange={(v) => {
            setFilter(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Occupancy</SelectItem>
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
                <TableHead>Revenue</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                    Loading rides...
                  </TableCell>
                </TableRow>
              ) : rides.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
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
                            {r.driver.vehicleName || 'Vehicle'} ({r.driver.vehicleNumber || 'N/A'})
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
                      {r.departureDate ? new Date(r.departureDate).toLocaleDateString() : 'N/A'} ·{' '}
                      {r.departureTime || 'N/A'}
                    </TableCell>
                    <TableCell>
                      {r.passengersCount || 0} joined · {r.availableSeats || 0} left
                    </TableCell>
                    <TableCell>
                      <p className="font-semibold">₹{r.grossRevenue || 0}</p>
                      <p className="text-xs text-muted-foreground">
                        Comm: ₹{r.platformCommission || 0}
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
                        {r.status}
                      </Badge>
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
    </div>
  );
}

export default AdminRides;
