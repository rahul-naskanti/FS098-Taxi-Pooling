import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { toast } from 'sonner';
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

function AdminDrivers() {
  const [drivers, setDrivers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [verificationStatus, setVerificationStatus] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalDrivers, setTotalDrivers] = useState(0);
  const [togglingDriverId, setTogglingDriverId] = useState(null);

  const fetchDrivers = async () => {
    setIsLoading(true);
    try {
      const res = await adminService.getDrivers({
        page,
        limit: 10,
        search,
        status: status === 'all' ? '' : status,
        verificationStatus: verificationStatus === 'all' ? '' : verificationStatus,
        sortBy,
      });
      if (res.success) {
        setDrivers(res.drivers);
        setTotalPages(res.totalPages);
        setTotalDrivers(res.totalDrivers);
      }
    } catch (err) {
      console.error('Error fetching drivers:', err);
      toast.error('Failed to load drivers.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDrivers();
  }, [page, status, verificationStatus, sortBy]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchDrivers();
  };

  const handleToggleStatus = async (driverId, currentActive) => {
    const actionLabel = currentActive ? 'Deactivate' : 'Reactivate';
    const reason = window.prompt(
      `Enter audit reason to ${actionLabel.toLowerCase()} this driver account (optional):`,
      ''
    );
    if (reason === null) return;
    setTogglingDriverId(driverId);
    try {
      const res = await adminService.toggleUserStatus(driverId, reason.trim());
      if (res.success) {
        setDrivers((prev) =>
          prev.map((d) => (d._id === driverId ? { ...d, isActive: res.isActive } : d))
        );
        toast.success(res.message || 'Driver status updated.');
      }
    } catch (err) {
      console.error('Failed to toggle driver status:', err);
      toast.error('Failed to toggle driver status.');
    } finally {
      setTogglingDriverId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Driver Management</h2>
          <p className="text-sm text-muted-foreground">
            Monitor driver profiles, vehicles, verification states, and platform earnings.
          </p>
        </div>
        <Badge variant="secondary">{totalDrivers} Total Drivers</Badge>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <form onSubmit={handleSearchSubmit} className="relative flex max-w-xs flex-1 gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search driver, vehicle, or license..."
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
            <SelectItem value="newest">Sort: Registration Date</SelectItem>
            <SelectItem value="earnings">Sort: Net Earnings</SelectItem>
            <SelectItem value="rides">Sort: Rides Created</SelectItem>
            <SelectItem value="verified">Sort: Verification</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={verificationStatus}
          onValueChange={(v) => {
            setVerificationStatus(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Verification</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="verified">Verified</SelectItem>
            <SelectItem value="rejected">Rejected</SelectItem>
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
            <SelectItem value="all">All Accounts</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="inactive">Deactivated</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent className="overflow-x-auto p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Driver</TableHead>
                <TableHead>Vehicle & Docs</TableHead>
                <TableHead>Rides / Earnings</TableHead>
                <TableHead>Verification</TableHead>
                <TableHead>Account</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                    Loading drivers...
                  </TableCell>
                </TableRow>
              ) : drivers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                    No drivers match your filter.
                  </TableCell>
                </TableRow>
              ) : (
                drivers.map((d) => (
                  <TableRow key={d._id}>
                    <TableCell>
                      <p className="font-medium">{d.fullName}</p>
                      <p className="text-xs text-muted-foreground">{d.email}</p>
                    </TableCell>
                    <TableCell>
                      <p className="text-sm">
                        {d.vehicleName || 'No Vehicle'} ({d.vehicleNumber || 'N/A'})
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Lic: {d.licenseNumber || 'N/A'} · Seats: {d.availableSeats || 0}
                      </p>
                    </TableCell>
                    <TableCell>
                      {d.ridesCreated || 0} pools · ₹{(d.earnings || 0).toLocaleString()}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          d.verificationStatus === 'verified'
                            ? 'secondary'
                            : d.verificationStatus === 'rejected'
                            ? 'destructive'
                            : 'default'
                        }
                        className="capitalize"
                      >
                        {d.verificationStatus || 'pending'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={d.isActive ? 'outline' : 'destructive'}>
                        {d.isActive ? 'Active' : 'Deactivated'}
                      </Badge>
                    </TableCell>
                    <TableCell className="space-x-2 text-right">
                      <Button asChild size="sm" variant="ghost">
                        <Link to="/admin/verifications">Review Docs</Link>
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={togglingDriverId === d._id}
                        onClick={() => handleToggleStatus(d._id, d.isActive)}
                      >
                        {togglingDriverId === d._id
                          ? 'Updating...'
                          : d.isActive
                          ? 'Deactivate'
                          : 'Reactivate'}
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
          Page {page} of {Math.max(1, totalPages)} ({totalDrivers} drivers)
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

export default AdminDrivers;
