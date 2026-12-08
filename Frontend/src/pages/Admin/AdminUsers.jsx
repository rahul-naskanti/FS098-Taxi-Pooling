import React, { useState, useEffect } from 'react';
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

function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all'); // 'all', 'active', 'inactive'
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalUsers, setTotalUsers] = useState(0);
  const [togglingUserId, setTogglingUserId] = useState(null);

  const fetchUsers = async () => {
    setIsLoading(true);
    try {
      const res = await adminService.getUsers({
        page,
        limit: 10,
        search,
        status: status === 'all' ? '' : status,
      });
      if (res.success) {
        setUsers(res.users);
        setTotalPages(res.totalPages);
        setTotalUsers(res.totalUsers);
      }
    } catch (err) {
      console.error('Error fetching users:', err);
      toast.error('Failed to load passengers.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [page, status]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchUsers();
  };

  const handleToggleStatus = async (userId, currentActive) => {
    const actionLabel = currentActive ? 'Deactivate' : 'Reactivate';
    const reason = window.prompt(
      `Enter audit reason to ${actionLabel.toLowerCase()} this account (optional):`,
      ''
    );
    if (reason === null) return;
    setTogglingUserId(userId);
    try {
      const res = await adminService.toggleUserStatus(userId, reason.trim());
      if (res.success) {
        setUsers((prev) =>
          prev.map((u) => (u._id === userId ? { ...u, isActive: res.isActive } : u))
        );
        toast.success(res.message || 'Status updated successfully');
      }
    } catch (err) {
      console.error('Failed to toggle status:', err);
      toast.error('Failed to toggle user status');
    } finally {
      setTogglingUserId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Passenger Management</h2>
          <p className="text-sm text-muted-foreground">
            Monitor and manage passenger accounts, bookings, and active status.
          </p>
        </div>
        <Badge variant="secondary">{totalUsers} Total Commuters</Badge>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <form onSubmit={handleSearchSubmit} className="relative flex max-w-xs flex-1 gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or email..."
              className="pl-9"
            />
          </div>
          <Button type="submit" variant="outline" size="sm">
            Search
          </Button>
        </form>

        <Select
          value={status}
          onValueChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="active">Active Only</SelectItem>
            <SelectItem value="inactive">Deactivated</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent className="overflow-x-auto p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Passenger</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Rides</TableHead>
                <TableHead>Estimated Savings</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                    Loading passengers...
                  </TableCell>
                </TableRow>
              ) : users.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                    No passengers match your filter.
                  </TableCell>
                </TableRow>
              ) : (
                users.map((u) => (
                  <TableRow key={u._id}>
                    <TableCell>
                      <p className="font-medium">{u.fullName}</p>
                      <p className="text-xs text-muted-foreground">
                        {u.email} · Joined {new Date(u.createdAt).toLocaleDateString()}
                      </p>
                    </TableCell>
                    <TableCell>{u.phone || 'N/A'}</TableCell>
                    <TableCell>{u.bookingCount || 0}</TableCell>
                    <TableCell>₹{(u.savingsEstimate || 0).toLocaleString()}</TableCell>
                    <TableCell>
                      <Badge variant={u.isActive ? 'secondary' : 'destructive'}>
                        {u.isActive ? 'Active' : 'Deactivated'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={togglingUserId === u._id}
                        onClick={() => handleToggleStatus(u._id, u.isActive)}
                      >
                        {togglingUserId === u._id
                          ? 'Updating...'
                          : u.isActive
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
          Page {page} of {Math.max(1, totalPages)} ({totalUsers} passengers)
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

export default AdminUsers;
