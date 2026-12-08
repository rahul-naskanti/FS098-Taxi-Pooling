import React, { useState, useEffect } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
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
          <CardHeader>
            <CardTitle className="text-base">Saved Routes</CardTitle>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline">
              <Link to="/passenger/routes">View Saved Routes</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default PassengerProfile;
