import React, { useState } from 'react';
import { Eye, Flag, Star, Ticket } from 'lucide-react';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { rideService } from '@/services/rideService';
import { ReportProblemDialog } from '@/components/common/ReportProblemDialog';

function RideHistory({
  historyList = [],
  onRefresh,
  embedded = false,
  onViewBooking,
  onCancelBooking,
}) {
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [reviewTarget, setReviewTarget] = useState(null);
  const [ratingValue, setRatingValue] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const [reportTarget, setReportTarget] = useState(null);

  const openReviewModal = (item) => {
    setReviewTarget(item);
    setRatingValue(5);
    setReviewText('');
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!reviewTarget) return;
    setSubmittingReview(true);
    try {
      const res = await rideService.submitReview({
        bookingId: reviewTarget.bookingId || reviewTarget.id,
        rating: ratingValue,
        review: reviewText.trim(),
      });
      if (res.success) {
        toast.success('Thank you! Your driver review has been published.');
        setReviewTarget(null);
        setReviewText('');
        if (onRefresh) await onRefresh();
      }
    } catch (err) {
      toast.error(err.message || 'Could not submit review');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="space-y-6">
      {!embedded && (
        <div>
          <h2 className="text-2xl font-bold">Ride History</h2>
          <p className="text-sm text-muted-foreground">
            Completed and cancelled reservations. Rate completed rides once and report trip issues if needed.
          </p>
        </div>
      )}

      <Card>
        <CardContent className="overflow-x-auto p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ticket</TableHead>
                <TableHead>Driver</TableHead>
                <TableHead>Route</TableHead>
                <TableHead>Departure</TableHead>
                <TableHead>Seats</TableHead>
                <TableHead>Total Fare</TableHead>
                <TableHead>Your Review</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {historyList.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="py-8 text-center text-muted-foreground">
                    No completed or cancelled rides yet.
                  </TableCell>
                </TableRow>
              ) : (
                historyList.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-mono text-xs">{item.bookingReference}</TableCell>
                    <TableCell className="font-medium">{item.driver}</TableCell>
                    <TableCell>{item.route}</TableCell>
                    <TableCell>{item.date}</TableCell>
                    <TableCell>{item.seatsBooked || 1}</TableCell>
                    <TableCell>₹{item.fare}</TableCell>
                    <TableCell>
                      {item.rating ? (
                        <span className="inline-flex items-center gap-1 font-medium">
                          <Star className="h-3.5 w-3.5 fill-primary text-primary" />
                          {item.rating}/5
                        </span>
                      ) : item.status === 'Completed' ? (
                        <Button size="sm" variant="outline" onClick={() => openReviewModal(item)}>
                          <Star className="mr-1 h-3.5 w-3.5" />
                          Rate Driver
                        </Button>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          item.status === 'Cancelled'
                            ? 'destructive'
                            : item.status === 'Status pending'
                              ? 'outline'
                              : 'secondary'
                        }
                        className={
                          item.status === 'Status pending'
                            ? 'border-amber-500/50 bg-amber-500/10 text-amber-800 dark:text-amber-200'
                            : 'capitalize'
                        }
                      >
                        {item.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="space-x-1 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          const bookingTarget = item.rawBooking || item;
                          if (onViewBooking) {
                            onViewBooking(bookingTarget);
                          } else {
                            setSelectedBooking(bookingTarget);
                          }
                        }}
                      >
                        <Eye className="mr-1 h-3.5 w-3.5" />
                        View
                      </Button>
                      {onCancelBooking && (item.canCancel || item.rawBooking?.canCancel) && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => onCancelBooking(item.rawBooking || item)}
                        >
                          Cancel
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Trip Summary Modal */}
      <Dialog open={!!selectedBooking} onOpenChange={(o) => !o && setSelectedBooking(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Ticket className="h-5 w-5 text-primary" />
              Trip Summary · {selectedBooking?.bookingReference}
            </DialogTitle>
            <DialogDescription>
              {selectedBooking?.pickup || selectedBooking?.route}
              {selectedBooking?.dropoff ? ` → ${selectedBooking.dropoff}` : ''}
            </DialogDescription>
          </DialogHeader>
          {selectedBooking && (
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/40 p-3">
                <div>
                  <p className="text-xs text-muted-foreground">Driver</p>
                  <p className="font-medium">{selectedBooking.driverName || selectedBooking.driver}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Vehicle</p>
                  <p className="font-medium">{selectedBooking.vehicle || 'Shared Vehicle'}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Departure</p>
                  <p className="font-medium">{selectedBooking.time || selectedBooking.date}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Seats & Fare</p>
                  <p className="font-medium">
                    {selectedBooking.seatsBooked || 1} seat(s) · ₹
                    {selectedBooking.totalFare ?? selectedBooking.fare}
                  </p>
                </div>
              </div>
              {selectedBooking.cancellationReason ? (
                <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3">
                  <p className="text-xs font-medium text-destructive">Cancellation Reason</p>
                  <p className="mt-1">{selectedBooking.cancellationReason}</p>
                </div>
              ) : null}
              {selectedBooking.review ? (
                <div className="rounded-lg border bg-muted/30 p-3">
                  <p className="text-xs font-semibold">
                    Your Rating: {selectedBooking.review.rating}/5 ★
                  </p>
                  {selectedBooking.review.review ? (
                    <p className="mt-1 text-muted-foreground">{selectedBooking.review.review}</p>
                  ) : null}
                </div>
              ) : null}
            </div>
          )}
          <DialogFooter className="flex flex-wrap gap-2 sm:justify-between">
            {selectedBooking && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-destructive hover:text-destructive"
                onClick={() => setReportTarget(selectedBooking)}
              >
                <Flag className="mr-1.5 h-3.5 w-3.5" />
                Report a Problem
              </Button>
            )}
            <Button variant="outline" onClick={() => setSelectedBooking(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Rate Driver Dialog */}
      <Dialog open={!!reviewTarget} onOpenChange={(o) => !o && setReviewTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rate Driver · {reviewTarget?.driver}</DialogTitle>
            <DialogDescription>
              Submit your verified rating for {reviewTarget?.route} ({reviewTarget?.bookingReference}).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmitReview} className="space-y-4">
            <div className="space-y-2">
              <Label>Rating (1–5 Stars)</Label>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Button
                    key={star}
                    type="button"
                    size="sm"
                    variant={ratingValue >= star ? 'default' : 'outline'}
                    onClick={() => setRatingValue(star)}
                  >
                    <Star
                      className={`mr-1 h-4 w-4 ${ratingValue >= star ? 'fill-current' : ''}`}
                    />
                    {star}
                  </Button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="review-comment">Comment (Optional)</Label>
              <Textarea
                id="review-comment"
                rows={3}
                placeholder="Share punctuality, driving smoothness, or route notes..."
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setReviewTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submittingReview}>
                {submittingReview ? 'Submitting...' : 'Submit Review'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ReportProblemDialog
        open={!!reportTarget}
        onOpenChange={(o) => !o && setReportTarget(null)}
        bookingId={reportTarget?.bookingId || reportTarget?.id}
        rideId={reportTarget?.rideId}
        contextLabel={
          reportTarget
            ? `Report issue for booking ${reportTarget.bookingReference || ''}`
            : ''
        }
      />
    </div>
  );
}

export default RideHistory;
