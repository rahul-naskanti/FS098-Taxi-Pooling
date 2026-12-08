import React, { useState } from 'react';
import { Copy, Flag, Users } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ReportProblemDialog } from '@/components/common/ReportProblemDialog';

function RideHistory({
  historyList = [],
  handleDuplicateRide,
  onViewPassengers,
  embedded = false,
}) {
  const [reportTarget, setReportTarget] = useState(null);

  return (
    <div className="space-y-6">
      {!embedded && (
        <div>
          <h2 className="text-2xl font-bold">Ride History</h2>
          <p className="text-sm text-muted-foreground">
            Completed and cancelled ride pools. Duplicate any previous route into a new draft or report an issue.
          </p>
        </div>
      )}

      <Card>
        <CardContent className="overflow-x-auto p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Route</TableHead>
                <TableHead>Departure</TableHead>
                <TableHead>Booked Seats</TableHead>
                <TableHead>Est. Net (90%)</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {historyList.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                    No completed or cancelled rides yet.
                  </TableCell>
                </TableRow>
              ) : (
                historyList.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">
                      <p>{item.route}</p>
                      {item.cancellationReason ? (
                        <p className="text-xs text-destructive">Reason: {item.cancellationReason}</p>
                      ) : null}
                    </TableCell>
                    <TableCell>{item.date}</TableCell>
                    <TableCell>{item.passengers}</TableCell>
                    <TableCell>₹{item.earned}</TableCell>
                    <TableCell>
                      <Badge
                        variant={item.status === 'Cancelled' ? 'destructive' : 'secondary'}
                        className="capitalize"
                      >
                        {item.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="space-x-1 text-right">
                      {onViewPassengers && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => onViewPassengers(item)}
                        >
                          <Users className="mr-1 h-3.5 w-3.5" />
                          Booked Passengers
                        </Button>
                      )}
                      {handleDuplicateRide && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleDuplicateRide(item)}
                        >
                          <Copy className="mr-1 h-3.5 w-3.5" />
                          Duplicate
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setReportTarget(item)}
                      >
                        <Flag className="mr-1 h-3.5 w-3.5" />
                        Report
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <ReportProblemDialog
        open={!!reportTarget}
        onOpenChange={(o) => !o && setReportTarget(null)}
        rideId={reportTarget?.id}
        contextLabel={reportTarget ? `Report issue for ride ${reportTarget.route}` : ''}
      />
    </div>
  );
}

export default RideHistory;
