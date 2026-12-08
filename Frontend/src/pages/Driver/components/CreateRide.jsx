import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Clock, Copy, PlusCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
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
  isDuplicateDraft = false,
  draftConfirmed = true,
  setDraftConfirmed,
  handleCreateRide,
  isVerifiedDriver = true,
  verificationStatus = 'verified',
  rejectionReason = '',
}) {
  const [errors, setErrors] = useState({});

  useEffect(() => {
    const tempErrors = {};
    if (pickup && !pickup.trim()) tempErrors.pickup = 'Pickup location is required';
    if (dropoff && !dropoff.trim()) tempErrors.dropoff = 'Drop location is required';

    if (date) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const selectedDateOnly = new Date(`${date}T00:00:00`);
      if (selectedDateOnly < today) {
        tempErrors.date = 'Departure date must be today or in the future';
      } else if (time) {
        const dt = new Date(`${date}T${time}`);
        if (!Number.isNaN(dt.getTime()) && dt <= new Date()) {
          tempErrors.time = 'Departure date and time must be in the future';
        }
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
  }, [pickup, dropoff, date, time, seats, price]);

  const isFormInvalid = () => {
    if (!isVerifiedDriver) {
      return true;
    }
    if (!pickup.trim() || !dropoff.trim() || !date || !time || !seats || !price) {
      return true;
    }
    if (isDuplicateDraft && !draftConfirmed) {
      return true;
    }
    return Object.keys(errors).length > 0;
  };

  const nowLocal = new Date();
  const minDateStr = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(nowLocal.getDate()).padStart(2, '0')}`;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h2 className="text-2xl font-bold">
          {isDuplicateDraft ? 'Duplicate Ride Draft' : 'Create Ride Pool'}
        </h2>
        <p className="text-sm text-muted-foreground">
          {isDuplicateDraft
            ? 'Route and vehicle details are prefilled. Choose a future departure and confirm seats & fare.'
            : 'Publish a route and share empty seats along your daily commute path.'}
        </p>
      </div>

      {!isVerifiedDriver && (
        <Alert
          variant={verificationStatus === 'rejected' ? 'destructive' : 'default'}
          className={
            verificationStatus === 'rejected'
              ? ''
              : 'border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200'
          }
        >
          {verificationStatus === 'rejected' ? (
            <AlertCircle className="h-4 w-4" />
          ) : (
            <Clock className="h-4 w-4" />
          )}
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="font-semibold">
                {verificationStatus === 'rejected'
                  ? 'Driver verification was rejected — you cannot publish rides yet.'
                  : 'Your driver account is pending verification — you cannot publish rides yet.'}
              </p>
              <p className="text-xs opacity-90">
                {verificationStatus === 'rejected'
                  ? rejectionReason ||
                    'Please review and resubmit updated driving license and vehicle documents.'
                  : 'An administrator needs to approve your submitted documents before your rides can go live.'}
              </p>
            </div>
            <Button
              asChild
              size="sm"
              variant={verificationStatus === 'rejected' ? 'destructive' : 'outline'}
            >
              <Link to="/driver/profile">Profile &amp; Verification</Link>
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {isDuplicateDraft && (
        <Alert>
          <Copy className="h-4 w-4" />
          <AlertDescription>
            Duplicated from a previous ride. Set a <strong>new future departure date and time</strong>{' '}
            and confirm the seat count and fare per seat below before publishing.
          </AlertDescription>
        </Alert>
      )}

      {formStatus && (
        <Alert className="border-success/40 bg-success/10">
          <CheckCircle2 className="h-4 w-4 text-success" />
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>{formStatus}</span>
            <Button asChild size="sm" variant="outline">
              <Link to="/driver/active-rides">View in My Rides</Link>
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
                  min={minDateStr}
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
                {errors.time && <p className="text-xs text-destructive">{errors.time}</p>}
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

            {isDuplicateDraft && setDraftConfirmed && (
              <label className="flex cursor-pointer items-start gap-2 rounded-lg border bg-muted/30 p-3 text-xs">
                <Checkbox
                  checked={draftConfirmed}
                  onCheckedChange={(c) => setDraftConfirmed(Boolean(c))}
                  className="mt-0.5"
                />
                <span>
                  I confirm the seat capacity (<strong>{seats || 0} seats</strong>) and fare (
                  <strong>₹{price || 0}/seat</strong>) and the new future departure schedule before
                  publishing.
                </span>
              </label>
            )}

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
