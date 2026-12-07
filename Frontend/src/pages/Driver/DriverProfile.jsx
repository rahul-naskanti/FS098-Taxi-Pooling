import React, { useState, useEffect } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Star, ShieldCheck, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { userService } from '@/services/userService';
import { validatePhone } from '@/utils/auth';

const REVIEWS = [
  {
    id: 1,
    passenger: 'Vivek K.',
    rating: 5,
    comment: 'Very punctual and friendly. Smooth driving on Hitech highway commutes!',
    date: 'May 22, 2026',
  },
  {
    id: 2,
    passenger: 'Priya M.',
    rating: 5,
    comment: 'Verified co-commutes make me feel secure. Safe ride!',
    date: 'May 20, 2026',
  },
];

function DriverProfile() {
  const outletContext = useOutletContext() || {};
  const [isLoading, setIsLoading] = useState(true);

  const [profile, setProfile] = useState({
    name: '',
    email: '',
    phone: '',
    company: '',
    vehicleName: '',
    vehicleNumber: '',
    licenseNumber: '',
    availableSeats: '0',
    sosContact: '',
    verificationStatus: 'pending',
  });

  const [preferredRoutes, setPreferredRoutes] = useState([
    { id: 1, pickup: 'Ameerpet', dropoff: 'Hitech City' },
    { id: 2, pickup: 'Madhapur', dropoff: 'Ameerpet' },
  ]);

  const [newRoutePickup, setNewRoutePickup] = useState('');
  const [newRouteDropoff, setNewRouteDropoff] = useState('');
  const [showAddRouteForm, setShowAddRouteForm] = useState(false);
  const [formErrors, setFormErrors] = useState({});

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const data = await userService.getCurrentUser();
        if (data.success && data.user) {
          setProfile({
            name: data.user.fullName || '',
            email: data.user.email || '',
            phone: data.user.phone || '',
            company: data.user.company || '',
            vehicleName: data.user.vehicleName || '',
            vehicleNumber: data.user.vehicleNumber || '',
            licenseNumber: data.user.licenseNumber || '',
            availableSeats: String(data.user.availableSeats || 0),
            sosContact: data.user.sosContact || '',
            verificationStatus: data.user.verificationStatus || 'pending',
          });
        }
      } catch (err) {
        console.error('Error fetching driver profile:', err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchProfile();
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    const tempErrors = {};
    if (!profile.name || !profile.name.trim()) {
      tempErrors.name = 'Full name is required';
    }
    if (!profile.phone || !validatePhone(profile.phone)) {
      tempErrors.phone = 'Please enter a valid 10-digit phone number';
    }
    if (profile.sosContact && !validatePhone(profile.sosContact)) {
      tempErrors.sosContact = 'Please enter a valid SOS contact number';
    }
    const rawSeats = String(profile.availableSeats ?? '').trim();
    if (rawSeats !== '' && rawSeats !== '0') {
      const seats = parseInt(rawSeats, 10);
      if (isNaN(seats) || seats < 1 || seats > 8) {
        tempErrors.seats = 'Seats must be between 1 and 8';
      }
    }

    setFormErrors(tempErrors);
    if (Object.keys(tempErrors).length > 0) return;

    try {
      const payload = {
        fullName: profile.name,
        phone: profile.phone,
        company: profile.company,
        vehicleName: profile.vehicleName,
        vehicleNumber: profile.vehicleNumber,
        licenseNumber: profile.licenseNumber,
        sosContact: profile.sosContact,
      };
      if (rawSeats !== '' && rawSeats !== '0') {
        payload.availableSeats = Number(rawSeats);
      }
      const data = await userService.updateProfile(payload);
      if (data.success) {
        if (outletContext.setUser && data.user) {
          outletContext.setUser(data.user);
        }
        toast.success('Driver profile updated.');
      }
    } catch (err) {
      toast.error(err.message || 'Failed to update profile');
    }
  };

  const handleDeleteRoute = (routeId) => {
    setPreferredRoutes((prev) => prev.filter((r) => r.id !== routeId));
    toast.info('Preferred route removed.');
  };

  const handleAddRoute = (e) => {
    e.preventDefault();
    if (!newRoutePickup.trim() || !newRouteDropoff.trim()) {
      toast.error('Please fill out both source and destination.');
      return;
    }
    setPreferredRoutes((prev) => [
      ...prev,
      { id: Date.now(), pickup: newRoutePickup.trim(), dropoff: newRouteDropoff.trim() },
    ]);
    setNewRoutePickup('');
    setNewRouteDropoff('');
    setShowAddRouteForm(false);
    toast.success('Preferred route added.');
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[300px] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-6 lg:col-span-8">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Driver & Vehicle Credentials</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProfile} className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="dp-name">Full Name</Label>
                <Input
                  id="dp-name"
                  value={profile.name}
                  onChange={(e) => {
                    setProfile({ ...profile, name: e.target.value });
                    if (formErrors.name) setFormErrors({ ...formErrors, name: '' });
                  }}
                />
                {formErrors.name && <p className="text-xs text-destructive">{formErrors.name}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="dp-email">Email</Label>
                <Input
                  id="dp-email"
                  type="email"
                  value={profile.email}
                  onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="dp-phone">Phone</Label>
                <Input
                  id="dp-phone"
                  type="tel"
                  value={profile.phone}
                  onChange={(e) => {
                    setProfile({ ...profile, phone: e.target.value });
                    if (formErrors.phone) setFormErrors({ ...formErrors, phone: '' });
                  }}
                />
                {formErrors.phone && <p className="text-xs text-destructive">{formErrors.phone}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="dp-company">Company / Organization</Label>
                <Input
                  id="dp-company"
                  value={profile.company}
                  onChange={(e) => setProfile({ ...profile, company: e.target.value })}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="dp-vname">Vehicle Name</Label>
                <Input
                  id="dp-vname"
                  value={profile.vehicleName}
                  onChange={(e) => setProfile({ ...profile, vehicleName: e.target.value })}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="dp-vnum">Vehicle Number</Label>
                <Input
                  id="dp-vnum"
                  value={profile.vehicleNumber}
                  onChange={(e) => setProfile({ ...profile, vehicleNumber: e.target.value })}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="dp-lic">License Number</Label>
                <Input
                  id="dp-lic"
                  value={profile.licenseNumber}
                  onChange={(e) => setProfile({ ...profile, licenseNumber: e.target.value })}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="dp-seats">Default Seat Capacity (Optional, 1–8)</Label>
                <Input
                  id="dp-seats"
                  type="number"
                  min={0}
                  max={8}
                  placeholder="Set per ride when publishing"
                  value={profile.availableSeats === 0 || profile.availableSeats === '0' ? '' : profile.availableSeats}
                  onChange={(e) => {
                    setProfile({ ...profile, availableSeats: e.target.value });
                    if (formErrors.seats) setFormErrors({ ...formErrors, seats: '' });
                  }}
                />
                {formErrors.seats && <p className="text-xs text-destructive">{formErrors.seats}</p>}
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="dp-sos">Emergency SOS Contact (Phone)</Label>
                <Input
                  id="dp-sos"
                  type="tel"
                  value={profile.sosContact}
                  onChange={(e) => {
                    setProfile({ ...profile, sosContact: e.target.value });
                    if (formErrors.sosContact) setFormErrors({ ...formErrors, sosContact: '' });
                  }}
                  placeholder="9876543210"
                />
                {formErrors.sosContact && (
                  <p className="text-xs text-destructive">{formErrors.sosContact}</p>
                )}
              </div>

              <div className="sm:col-span-2">
                <Button type="submit">Save Credentials</Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Passenger Reviews</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {REVIEWS.map((rev) => (
              <div key={rev.id} className="rounded-lg border p-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{rev.passenger}</span>
                  <span className="inline-flex items-center gap-1 text-xs">
                    <Star className="h-3.5 w-3.5 fill-primary text-primary" />
                    {rev.rating}.0 · {rev.date}
                  </span>
                </div>
                <p className="mt-1 text-muted-foreground">{rev.comment}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="space-y-6 lg:col-span-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Driver Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-teal" />
              <Badge
                variant={
                  profile.verificationStatus === 'verified'
                    ? 'secondary'
                    : profile.verificationStatus === 'rejected'
                    ? 'destructive'
                    : 'default'
                }
                className="capitalize"
              >
                {profile.verificationStatus}
              </Badge>
            </div>
            <p className="font-semibold">{profile.name || 'Driver'}</p>
            <p className="text-muted-foreground">{profile.email}</p>
            <p className="text-muted-foreground">{profile.phone}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Preferred Routes</CardTitle>
            {!showAddRouteForm && (
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-7 w-7"
                onClick={() => setShowAddRouteForm(true)}
                aria-label="Add preferred route"
              >
                <Plus className="h-3.5 w-3.5" />
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm">
            {showAddRouteForm && (
              <form onSubmit={handleAddRoute} className="space-y-2 rounded-lg border bg-muted/40 p-3">
                <Input
                  value={newRoutePickup}
                  onChange={(e) => setNewRoutePickup(e.target.value)}
                  placeholder="Source pickup"
                />
                <Input
                  value={newRouteDropoff}
                  onChange={(e) => setNewRouteDropoff(e.target.value)}
                  placeholder="Destination drop-off"
                />
                <div className="flex gap-2">
                  <Button type="submit" size="sm" className="flex-1">
                    Add
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setShowAddRouteForm(false)}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            )}

            {preferredRoutes.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between rounded-md border bg-muted/40 px-3 py-2"
              >
                <span>
                  {r.pickup} → {r.dropoff}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-muted-foreground hover:text-destructive"
                  onClick={() => handleDeleteRoute(r.id)}
                  aria-label="Delete route"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default DriverProfile;
