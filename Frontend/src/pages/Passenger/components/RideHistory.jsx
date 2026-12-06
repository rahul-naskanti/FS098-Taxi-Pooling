import React from 'react';
import { Star } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

function RideHistory({ historyList = [] }) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Ride History</h2>
        <p className="text-sm text-muted-foreground">
          Review your past commutes, fares, and ratings.
        </p>
      </div>

      <Card>
        <CardContent className="overflow-x-auto p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Driver</TableHead>
                <TableHead>Route</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Fare Paid</TableHead>
                <TableHead>Rating</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {historyList.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                    No ride history found. Book your first ride pool to view your commute logs here.
                  </TableCell>
                </TableRow>
              ) : (
                historyList.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">{item.driver}</TableCell>
                    <TableCell>{item.route}</TableCell>
                    <TableCell>{item.date}</TableCell>
                    <TableCell>₹{item.fare}</TableCell>
                    <TableCell>
                      {item.rating ? (
                        <span className="inline-flex items-center gap-1">
                          <Star className="h-3.5 w-3.5 fill-primary text-primary" />
                          {item.rating}.0
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={item.status === 'Cancelled' ? 'destructive' : 'secondary'}
                        className="capitalize"
                      >
                        {item.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

export default RideHistory;
