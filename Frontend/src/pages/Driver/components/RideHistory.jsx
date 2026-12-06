import React from 'react';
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
          Review completed ride pools, passenger counts, and earnings.
        </p>
      </div>

      <Card>
        <CardContent className="overflow-x-auto p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Route</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Passengers</TableHead>
                <TableHead>Earnings</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {historyList.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                    No ride history found. Create your first ride pool to view trip logs here.
                  </TableCell>
                </TableRow>
              ) : (
                historyList.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">{item.route}</TableCell>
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
