import React, { useState, useEffect } from 'react';
import { Flag } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { adminService } from '@/services/adminService';

function AdminReports() {
  const [reports, setReports] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [selectedReport, setSelectedReport] = useState(null);
  const [editStatus, setEditStatus] = useState('in_review');
  const [assignedTo, setAssignedTo] = useState('');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchReports = async () => {
    setIsLoading(true);
    try {
      const res = await adminService.getReports({
        status: statusFilter === 'all' ? '' : statusFilter,
        category: categoryFilter === 'all' ? '' : categoryFilter,
      });
      if (res.success) {
        setReports(res.reports || []);
      }
    } catch (err) {
      toast.error(err.message || 'Failed to load support reports');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, [statusFilter, categoryFilter]);

  const openReport = (rep) => {
    setSelectedReport(rep);
    setEditStatus(rep.status || 'open');
    setAssignedTo(rep.assignedTo || '');
    setResolutionNotes(rep.resolutionNotes || '');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!selectedReport) return;
    setSaving(true);
    try {
      const res = await adminService.updateReport(selectedReport._id, {
        status: editStatus,
        assignedTo: assignedTo.trim(),
        resolutionNotes: resolutionNotes.trim(),
      });
      if (res.success) {
        toast.success('Report updated and reporter notified.');
        setSelectedReport(null);
        await fetchReports();
      }
    } catch (err) {
      toast.error(err.message || 'Failed to update report');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Support & Incident Reports</h2>
          <p className="text-sm text-muted-foreground">
            Private incident reports submitted by passengers and drivers for admin triage and resolution.
          </p>
        </div>
        <Badge variant="secondary">{reports.length} Report(s)</Badge>
      </div>

      <div className="flex flex-wrap gap-3">
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Status: All</SelectItem>
            <SelectItem value="open">Open</SelectItem>
            <SelectItem value="in_review">In Review</SelectItem>
            <SelectItem value="resolved">Resolved</SelectItem>
            <SelectItem value="dismissed">Dismissed</SelectItem>
          </SelectContent>
        </Select>

        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Category: All</SelectItem>
            <SelectItem value="safety">Safety</SelectItem>
            <SelectItem value="payment_fare">Payment / Fare</SelectItem>
            <SelectItem value="driver_behavior">Driver Behavior</SelectItem>
            <SelectItem value="passenger_behavior">Passenger Behavior</SelectItem>
            <SelectItem value="vehicle_condition">Vehicle Condition</SelectItem>
            <SelectItem value="cancellation_dispute">Cancellation Dispute</SelectItem>
            <SelectItem value="other">Other</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent className="overflow-x-auto p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Category</TableHead>
                <TableHead>Reporter</TableHead>
                <TableHead>Linked Ride / Booking</TableHead>
                <TableHead>Assigned To</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                    Loading reports...
                  </TableCell>
                </TableRow>
              ) : reports.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                    No reports matching selected filters.
                  </TableCell>
                </TableRow>
              ) : (
                reports.map((rep) => (
                  <TableRow key={rep._id}>
                    <TableCell className="font-medium capitalize">
                      {String(rep.category || '').replace('_', ' ')}
                    </TableCell>
                    <TableCell>
                      <p className="font-medium">{rep.reporter?.fullName || 'Reporter'}</p>
                      <p className="text-xs capitalize text-muted-foreground">
                        {rep.reporterRole} · {rep.reporter?.email || ''}
                      </p>
                    </TableCell>
                    <TableCell className="text-xs">
                      {rep.booking?.bookingReference ? (
                        <p className="font-mono font-semibold">{rep.booking.bookingReference}</p>
                      ) : null}
                      {rep.ride ? (
                        <p className="text-muted-foreground">
                          {rep.ride.pickupLocation} → {rep.ride.dropLocation}
                        </p>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>{rep.assignedTo || 'Unassigned'}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          rep.status === 'open'
                            ? 'destructive'
                            : rep.status === 'resolved'
                              ? 'secondary'
                              : 'default'
                        }
                        className="capitalize"
                      >
                        {String(rep.status).replace('_', ' ')}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="outline" onClick={() => openReport(rep)}>
                        Manage
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={!!selectedReport} onOpenChange={(o) => !o && setSelectedReport(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Flag className="h-4 w-4 text-primary" />
              Manage Report
            </DialogTitle>
            <DialogDescription>
              Reported by {selectedReport?.reporter?.fullName} ({selectedReport?.reporterRole}) on{' '}
              {selectedReport?.createdAt ? new Date(selectedReport.createdAt).toLocaleString() : ''}
            </DialogDescription>
          </DialogHeader>

          {selectedReport && (
            <form onSubmit={handleSave} className="space-y-4 text-sm">
              <div className="rounded-lg border bg-muted/40 p-3">
                <p className="text-xs font-semibold text-muted-foreground capitalize">
                  {String(selectedReport.category).replace('_', ' ')}
                </p>
                <p className="mt-1">{selectedReport.description}</p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Status</Label>
                  <Select value={editStatus} onValueChange={setEditStatus}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="open">Open</SelectItem>
                      <SelectItem value="in_review">In Review</SelectItem>
                      <SelectItem value="resolved">Resolved</SelectItem>
                      <SelectItem value="dismissed">Dismissed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="rep-assign">Assigned Admin</Label>
                  <Input
                    id="rep-assign"
                    value={assignedTo}
                    onChange={(e) => setAssignedTo(e.target.value)}
                    placeholder="e.g. Ops Lead"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="rep-notes">Resolution Notes</Label>
                <Textarea
                  id="rep-notes"
                  rows={3}
                  value={resolutionNotes}
                  onChange={(e) => setResolutionNotes(e.target.value)}
                  placeholder="Document findings and actions taken..."
                />
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setSelectedReport(null)}>
                  Close
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Resolution'}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default AdminReports;
