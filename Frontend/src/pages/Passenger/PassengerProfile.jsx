import React, { useState, useEffect } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { AlertCircle, Bookmark, MapPin, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { userService } from '@/services/userService';
import { rideService } from '@/services/rideService';
import { validatePhone } from '@/utils/auth';

function PassengerProfile() {
  const outletContext = useOutletContext() || {};
  const [isLoading, setIsLoading] = useState(true);
  const [profileError, setProfileError] = useState('');

  const [profile, setProfile] = useState({
    name: '',
    email: '',
    phone: '',
    company: '',
    sosContact: '',
  });

  const [savedRides, setSavedRides] = useState([]);
  const [loadingSavedRides, setLoadingSavedRides] = useState(true);
  const [savedRidesError, setSavedRidesError] = useState('');
  const [formErrors, setFormErrors] = useState({});

  const loadSavedRides = async () => {
    setLoadingSavedRides(true);
    setSavedRidesError('');
    try {
      const res = await rideService.getSavedRides();
      if (res.success && Array.isArray(res.savedRides)) {
        setSavedRides(res.savedRides);
      } else {
        setSavedRidesError(res.message || 'Could not load saved routes.');
      }
    } catch (err) {
      setSavedRidesError(err.message || 'Could not load saved routes.');
    } finally {
      setLoadingSavedRides(false);
    }
  };

  useEffect(() => {
    const fetchProfileAndRoutes = async () => {
      setIsLoading(true);
      setProfileError('');
      const [userResult] = await Promise.allSettled([
        userService.getCurrentUser(),
        loadSavedRides(),
      ]);

      if (userResult.status === 'fulfilled' && userResult.value?.success && userResult.value.user) {
        const u = userResult.value.user;
        setProfile({
          name: u.fullName || '',
          email: u.email || '',
          phone: u.phone || '',
          company: u.company || '',
          sosContact: u.sosContact || '',
        });
      } else {
        const errMsg =
          userResult.status === 'rejected'
            ? userResult.reason?.message
            : userResult.value?.message;
        setProfileError(errMsg || 'Failed to load profile.');
      }
      setIsLoading(false);
    };

    fetchProfileAndRoutes();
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
      tempErrors.sosContact = 'Please enter a valid emergency contact number';
    }

    setFormErrors(tempErrors);
    if (Object.keys(tempErrors).length > 0) return;

    try {
      const data = await userService.updateProfile({
        fullName: profile.name.trim(),
        phone: profile.phone.trim(),
        company: profile.company.trim(),
        sosContact: profile.sosContact.trim(),
      });
      if (data.success) {
        if (outletContext.setUser && data.user) {
          outletContext.setUser(data.user);
        }
        toast.success('Profile updated.');
      }
    } catch (err) {
      toast.error(err.message || 'Failed to update profile');
    }
  };

  const handleUnsaveRoute = async (rideId) => {
    try {
      const res = await rideService.saveRide(rideId);
      if (res.success) {
        setSavedRides((prev) => prev.filter((r) => r._id !== rideId));
        toast.info('Removed from saved routes.');
      }
    } catch (err) {
      toast.error(err.message || 'Failed to remove saved route');
    }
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
        {profileError && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{profileError}</AlertDescription>
          </Alert>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Personal &amp; Company Details</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="pp-name">Full Name</Label>
                  <Input
                    id="pp-name"
                    value={profile.name}
                    onChange={(e) => {
                      setProfile({ ...profile, name: e.target.value });
                      if (formErrors.name) setFormErrors({ ...formErrors, name: '' });
                    }}
                  />
                  {formErrors.name && <p className="text-xs text-destructive">{formErrors.name}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pp-email">Email</Label>
                  <Input id="pp-email" type="email" value={profile.email} disabled />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pp-phone">Phone</Label>
                  <Input
                    id="pp-phone"
                    type="tel"
                    value={profile.phone}
                    onChange={(e) => {
                      setProfile({ ...profile, phone: e.target.value });
                      if (formErrors.phone) setFormErrors({ ...formErrors, phone: '' });
                    }}
                  />
                  {formErrors.phone && (
                    <p className="text-xs text-destructive">{formErrors.phone}</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pp-company">Company / Organization</Label>
                  <Input
                    id="pp-company"
                    value={profile.company}
                    onChange={(e) => setProfile({ ...profile, company: e.target.value })}
                  />
                </div>
              </div>
              <Button type="submit">Save Profile Changes</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Emergency Contact</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="pp-sos">Primary SOS Contact (Phone)</Label>
                <Input
                  id="pp-sos"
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
              <Button type="submit" variant="outline">
                Save Emergency Contact
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-6 lg:col-span-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Account Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-teal" />
              <Badge variant="secondary">Passenger Account</Badge>
            </div>
            <p className="font-semibold">{profile.name || 'Passenger'}</p>
            <p className="text-muted-foreground">{profile.email}</p>
            <p className="text-muted-foreground">{profile.phone}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle className="text-base">Saved Routes</CardTitle>
            <Link
              to="/passenger/routes"
              className="text-xs font-medium text-teal hover:underline"
            >
              Open in Find Rides
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {loadingSavedRides && savedRides.length === 0 ? (
              <p className="text-xs text-muted-foreground">Loading saved routes...</p>
            ) : savedRidesError ? (
              <div className="space-y-2">
                <p className="text-xs text-destructive">{savedRidesError}</p>
                <Button type="button" size="sm" variant="outline" onClick={loadSavedRides}>
                  <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                  Retry
                </Button>
              </div>
            ) : savedRides.length === 0 ? (
              <div className="space-y-3 rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
                <p>No saved routes yet. Bookmark rides in Find Rides to keep quick shortcuts here.</p>
                <Button asChild size="sm" variant="outline">
                  <Link to="/passenger/routes">
                    <Bookmark className="mr-1.5 h-3.5 w-3.5" />
                    Browse in Find Rides
                  </Link>
                </Button>
              </div>
            ) : (
              savedRides.map((r) => {
                const searchHref = `/passenger/find-rides?pickup=${encodeURIComponent(
                  r.pickupLocation || ''
                )}&drop=${encodeURIComponent(r.dropLocation || '')}`;
                return (
                  <div
                    key={r._id}
                    className="flex items-center justify-between gap-2 rounded-lg border p-3 text-sm"
                  >
                    <Link to={searchHref} className="min-w-0 flex-1 hover:underline">
                      <p className="flex items-center gap-1.5 font-medium">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-teal" />
                        <span className="truncate">
                          {r.pickupLocation} → {r.dropLocation}
                        </span>
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Prefill in Find Rides
                      </p>
                    </Link>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive"
                      onClick={() => handleUnsaveRoute(r._id)}
                      aria-label={`Remove saved route ${r.pickupLocation} to ${r.dropLocation}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default PassengerProfile;
