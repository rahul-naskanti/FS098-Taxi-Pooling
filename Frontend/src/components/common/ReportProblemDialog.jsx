import React, { useState } from 'react';
import { Flag } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { rideService } from '@/services/rideService';

const CATEGORIES = [
  { value: 'safety', label: 'Safety Concern' },
  { value: 'payment_fare', label: 'Payment or Fare Discrepancy' },
  { value: 'driver_behavior', label: 'Driver Conduct' },
  { value: 'passenger_behavior', label: 'Passenger Conduct' },
  { value: 'vehicle_condition', label: 'Vehicle Condition / Mismatch' },
  { value: 'cancellation_dispute', label: 'Cancellation Dispute' },
  { value: 'other', label: 'Other Issue' },
];

export function ReportProblemDialog({ open, onOpenChange, rideId, bookingId, contextLabel = '' }) {
  const [category, setCategory] = useState('safety');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (description.trim().length < 10) {
      toast.error('Please enter at least 10 characters describing the issue.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await rideService.createReport({
        rideId,
        bookingId,
        category,
        description: description.trim(),
      });
      if (res.success) {
        toast.success('Problem report submitted privately to platform administrators.');
        setDescription('');
        setCategory('safety');
        onOpenChange(false);
      }
    } catch (err) {
      toast.error(err.message || 'Failed to submit problem report');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Flag className="h-4 w-4 text-destructive" />
            Report a Problem
          </DialogTitle>
          <DialogDescription>
            {contextLabel || 'Submit a private issue report for admin investigation.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Issue Category</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((c) => (
                  <SelectItem key={c.value} value={c.value}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="report-desc">Details *</Label>
            <Textarea
              id="report-desc"
              rows={4}
              placeholder="Describe what happened cleanly (minimum 10 characters)..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="destructive" disabled={submitting}>
              {submitting ? 'Submitting...' : 'Submit Report'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default ReportProblemDialog;
