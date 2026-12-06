import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, PlusCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';

function CreateRide({
  pickup,
  setPickup,
  dropoff,
  setDropoff,
  date,
  setDate,
  time,
  setTime,
  seats,
  setSeats,
  vehicle,
  setVehicle,
  price,
  setPrice,
  notes,
  setNotes,
  formStatus,
  handleCreateRide,
}) {
  const [errors, setErrors] = useState({});

  useEffect(() => {
    const tempErrors = {};
    if (pickup && !pickup.trim()) tempErrors.pickup = 'Pickup location is required';
    if (dropoff && !dropoff.trim()) tempErrors.dropoff = 'Drop location is required';

    if (date) {
      const selectedDate = new Date(date);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (selectedDate < today) {
        tempErrors.date = 'Date cannot be in the past';
      }
    }

    if (seats) {
      const seatCount = parseInt(seats, 10);
      if (isNaN(seatCount) || seatCount < 1 || seatCount > 8) {
        tempErrors.seats = 'Seats must be between 1 and 8';
      }
    }

    if (price) {
      const priceVal = parseInt(price, 10);
      if (isNaN(priceVal) || priceVal < 10 || priceVal > 300) {
        tempErrors.price = 'Price per seat must be between ₹10 and ₹300';
      }
    }

    setErrors(tempErrors);
  }, [pickup, dropoff, date, seats, price]);

  const isFormInvalid = () => {
    if (!pickup.trim() || !dropoff.trim() || !date || !time || !seats || !price) {
      return true;
    }
    return Object.keys(errors).length > 0;
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Create Ride Pool</h2>
        <p className="text-sm text-muted-foreground">
          Publish a route and share empty seats along your daily commute path.
        </p>
      </div>

      {formStatus && (
        <Alert className="border-success/40 bg-success/10">
          <CheckCircle2 className="h-4 w-4 text-success" />
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>{formStatus}</span>
            <Button asChild size="sm" variant="outline">
              <Link to="/driver/active-rides">View Active Rides</Link>
            </Button>
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Pool Route & Schedule</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreateRide} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="cr-pickup">Pickup Location</Label>
                <Input
                  id="cr-pickup"
                  value={pickup}
                  onChange={(e) => setPickup(e.target.value)}
                  placeholder="e.g. Ameerpet"
                  required
                />
                {errors.pickup && <p className="text-xs text-destructive">{errors.pickup}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cr-dropoff">Drop-off Location</Label>
                <Input
                  id="cr-dropoff"
                  value={dropoff}
                  onChange={(e) => setDropoff(e.target.value)}
                  placeholder="e.g. Hitech City"
                  required
                />
                {errors.dropoff && <p className="text-xs text-destructive">{errors.dropoff}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cr-date">Departure Date</Label>
                <Input
                  id="cr-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
                {errors.date && <p className="text-xs text-destructive">{errors.date}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cr-time">Departure Time</Label>
                <Input
                  id="cr-time"
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label>Vehicle Class</Label>
                <Select value={vehicle} onValueChange={setVehicle}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Hatchback">Hatchback</SelectItem>
                    <SelectItem value="Sedan">Sedan</SelectItem>
                    <SelectItem value="SUV">SUV</SelectItem>
                    <SelectItem value="Auto">Auto</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="cr-seats">Seats</Label>
                  <Input
                    id="cr-seats"
                    type="number"
                    min={1}
                    max={8}
                    value={seats}
                    onChange={(e) => setSeats(e.target.value)}
                    required
                  />
                  {errors.seats && <p className="text-xs text-destructive">{errors.seats}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cr-fare">Fare / Seat (₹)</Label>
                  <Input
                    id="cr-fare"
                    type="number"
                    min={10}
                    max={300}
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    required
                  />
                  {errors.price && <p className="text-xs text-destructive">{errors.price}</p>}
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cr-notes">Route Notes</Label>
              <Textarea
                id="cr-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Pickup gate, luggage allowance, AC preference..."
              />
            </div>

            <Button type="submit" className="w-full" disabled={isFormInvalid()}>
              <PlusCircle className="mr-1.5 h-4 w-4" />
              Publish Ride Pool
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export default CreateRide;
