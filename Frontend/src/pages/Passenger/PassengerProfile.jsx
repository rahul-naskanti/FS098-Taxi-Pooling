import React, { useState, useEffect } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { Plus, Trash2, MapPin, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { userService } from '@/services/userService';
import { validatePhone } from '@/utils/auth';

function PassengerProfile() {
  const outletContext = useOutletContext() || {};
  const [isLoading, setIsLoading] = useState(true);

  const [profile, setProfile] = useState({
    name: '',
    email: '',
    phone: '',
    company: '',
    sosContact: '',
  });

  const [preferences, setPreferences] = useState({
    rideType: 'ac',
    ambience: 'quiet',
    detourLimit: '10',
    genderMatch: 'any',
  });

  const [savedRoutes, setSavedRoutes] = useState([
    { id: 1, name: 'Office Commute', pickup: 'Ameerpet', dropoff: 'Hitech City', matches: 4 },
    { id: 2, name: 'Weekend Route', pickup: 'Secunderabad', dropoff: 'Gachibowli', matches: 2 },
    { id: 3, name: 'College Path', pickup: 'Kukatpally', dropoff: 'Madhapur', matches: 3 },
  ]);

  const [newRouteName, setNewRouteName] = useState('');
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
            sosContact: data.user.sosContact || '',
          });
        }
      } catch (err) {
        console.error('Error fetching passenger profile:', err);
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
      tempErrors.sosContact = 'Please enter a valid emergency contact number';
    }

    setFormErrors(tempErrors);
    if (Object.keys(tempErrors).length > 0) return;

    try {
      const data = await userService.updateProfile({
        fullName: profile.name,
        phone: profile.phone,
        company: profile.company,
        sosContact: profile.sosContact,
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

  const handleSavePreferences = (e) => {
    e.preventDefault();
    toast.success('Ride preferences saved.');
  };

  const handleDeleteRoute = (routeId) => {
    setSavedRoutes((prev) => prev.filter((r) => r.id !== routeId));
    toast.info('Saved route deleted.');
  };

  const handleAddRoute = (e) => {
    e.preventDefault();
    if (!newRouteName.trim() || !newRoutePickup.trim() || !newRouteDropoff.trim()) {
      toast.error('Please fill out all fields to add a route.');
      return;
    }
    const newRoute = {
      id: Date.now(),
      name: newRouteName.trim(),
      pickup: newRoutePickup.trim(),
      dropoff: newRouteDropoff.trim(),
      matches: Math.floor(Math.random() * 4) + 1,
    };
    setSavedRoutes((prev) => [...prev, newRoute]);
    setNewRouteName('');
    setNewRoutePickup('');
    setNewRouteDropoff('');
    setShowAddRouteForm(false);
    toast.success('New saved route added.');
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
            <CardTitle className="text-base">Personal & Company Details</CardTitle>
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
                  <Label htmlFor="pp-email">Verified Email</Label>
                  <Input
                    id="pp-email"
                    type="email"
                    value={profile.email}
                    onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                  />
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
            <CardTitle className="text-base">Commuter Ride Preferences</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSavePreferences} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Cab Air Conditioning</Label>
                  <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1 text-xs font-medium">
                    {[
                      { id: 'ac', label: 'AC Only' },
                      { id: 'non-ac', label: 'Non-AC' },
                      { id: 'no-preference', label: 'Any' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPreferences({ ...preferences, rideType: opt.id })}
                        className={`cursor-pointer rounded-md py-1.5 transition-colors ${
                          preferences.rideType === opt.id
                            ? 'bg-card text-foreground shadow-xs'
                            : 'text-muted-foreground'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>Ride Atmosphere</Label>
                  <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1 text-xs font-medium">
                    {[
                      { id: 'quiet', label: 'Quiet' },
                      { id: 'chatty', label: 'Friendly' },
                      { id: 'music', label: 'Music' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPreferences({ ...preferences, ambience: opt.id })}
                        className={`cursor-pointer rounded-md py-1.5 transition-colors ${
                          preferences.ambience === opt.id
                            ? 'bg-card text-foreground shadow-xs'
                            : 'text-muted-foreground'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>Maximum Route Detour</Label>
                  <div className="grid grid-cols-4 gap-1 rounded-lg bg-muted p-1 text-xs font-medium">
                    {['5', '10', '15', '20'].map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => setPreferences({ ...preferences, detourLimit: mins })}
                        className={`cursor-pointer rounded-md py-1.5 transition-colors ${
                          preferences.detourLimit === mins
                            ? 'bg-card text-foreground shadow-xs'
                            : 'text-muted-foreground'
                        }`}
                      >
                        {mins}m
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>Co-Commuter Filter</Label>
                  <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1 text-xs font-medium">
                    {[
                      { id: 'any', label: 'All Matches' },
                      { id: 'same-gender', label: 'Same Gender' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPreferences({ ...preferences, genderMatch: opt.id })}
                        className={`cursor-pointer rounded-md py-1.5 transition-colors ${
                          preferences.genderMatch === opt.id
                            ? 'bg-card text-foreground shadow-xs'
                            : 'text-muted-foreground'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <Button type="submit" variant="outline">
                Save Preferences
              </Button>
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
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Saved Route Shortcuts</CardTitle>
            {!showAddRouteForm && (
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-7 w-7"
                onClick={() => setShowAddRouteForm(true)}
                aria-label="Add saved route"
              >
                <Plus className="h-3.5 w-3.5" />
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-3">
            {showAddRouteForm && (
              <form onSubmit={handleAddRoute} className="space-y-2 rounded-lg border bg-muted/40 p-3">
                <Input
                  value={newRouteName}
                  onChange={(e) => setNewRouteName(e.target.value)}
                  placeholder="Shortcut name (e.g. Office)"
                />
                <Input
                  value={newRoutePickup}
                  onChange={(e) => setNewRoutePickup(e.target.value)}
                  placeholder="Pickup location"
                />
                <Input
                  value={newRouteDropoff}
                  onChange={(e) => setNewRouteDropoff(e.target.value)}
                  placeholder="Drop-off location"
                />
                <div className="flex gap-2">
                  <Button type="submit" size="sm" className="flex-1">
                    Save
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

            {savedRoutes.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between gap-2 rounded-lg border p-3 text-sm"
              >
                <Link to="/passenger/find-rides" className="min-w-0 flex-1 hover:underline">
                  <p className="font-medium">{r.name}</p>
                  <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                    <MapPin className="h-3 w-3 shrink-0 text-teal" />
                    {r.pickup} → {r.dropoff}
                  </p>
                </Link>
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

export default PassengerProfile;
