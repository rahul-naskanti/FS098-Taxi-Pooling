import React, { useState, useEffect } from 'react';
import { useOutletContext } from 'react-router-dom';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { userService } from '@/services/userService';
import { validatePhone, checkPasswordStrength } from '@/utils/auth';

function AdminProfile() {
  const outletContext = useOutletContext() || {};
  const [profileData, setProfileData] = useState({
    fullName: '',
    email: '',
    phone: '',
    company: '',
    sosContact: '',
  });

  const [passwordData, setPasswordData] = useState({
    newPassword: '',
    confirmPassword: '',
  });

  const [isLoading, setIsLoading] = useState(true);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  useEffect(() => {
    const fetchProfile = async () => {
      setIsLoading(true);
      try {
        const res = await userService.getCurrentUser();
        if (res.success && res.user) {
          setProfileData({
            fullName: res.user.fullName || '',
            email: res.user.email || '',
            phone: res.user.phone || '',
            company: res.user.company || '',
            sosContact: res.user.sosContact || '',
          });
        }
      } catch (err) {
        console.error('Error fetching admin profile:', err);
        toast.error('Failed to load profile data');
      } finally {
        setIsLoading(false);
      }
    };
    fetchProfile();
  }, []);

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    if (!profileData.fullName.trim() || !profileData.phone.trim()) {
      toast.error('Full name and phone number are required');
      return;
    }
    if (!validatePhone(profileData.phone)) {
      toast.error('Please enter a valid 10-digit phone number');
      return;
    }
    if (profileData.sosContact && !validatePhone(profileData.sosContact)) {
      toast.error('Please enter a valid SOS contact phone number');
      return;
    }

    setIsSavingProfile(true);
    try {
      const res = await userService.updateProfile({
        fullName: profileData.fullName,
        phone: profileData.phone,
        company: profileData.company,
        sosContact: profileData.sosContact,
      });
      if (res.success) {
        if (outletContext.setUser && res.user) {
          outletContext.setUser(res.user);
        }
        toast.success('Admin account details saved.');
      }
    } catch (err) {
      console.error('Failed to update profile:', err);
      toast.error(err.message || 'Failed to update profile details');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (!passwordData.newPassword.trim()) {
      toast.error('Please enter a new password');
      return;
    }

    const pwdCheck = checkPasswordStrength(passwordData.newPassword);
    if (!pwdCheck.isValid) {
      toast.error(pwdCheck.message);
      return;
    }
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }

    setIsSavingPassword(true);
    try {
      const res = await userService.updateProfile({
        fullName: profileData.fullName,
        phone: profileData.phone,
        company: profileData.company,
        sosContact: profileData.sosContact,
        password: passwordData.newPassword,
      });
      if (res.success) {
        toast.success('Password updated.');
        setPasswordData({ newPassword: '', confirmPassword: '' });
      }
    } catch (err) {
      console.error('Failed to change password:', err);
      toast.error(err.message || 'Failed to update password');
    } finally {
      setIsSavingPassword(false);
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
    <div className="mx-auto max-w-2xl space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Account Details</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleProfileSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ap-name">Full Name</Label>
                <Input
                  id="ap-name"
                  value={profileData.fullName}
                  onChange={(e) => setProfileData({ ...profileData, fullName: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ap-phone">Phone</Label>
                <Input
                  id="ap-phone"
                  value={profileData.phone}
                  onChange={(e) => setProfileData({ ...profileData, phone: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ap-email">Email (Locked)</Label>
              <Input id="ap-email" value={profileData.email} disabled />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ap-company">Company / Affiliation</Label>
                <Input
                  id="ap-company"
                  value={profileData.company}
                  onChange={(e) => setProfileData({ ...profileData, company: e.target.value })}
                  placeholder="TaxiPool HQ"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ap-sos">SOS Alert Contact</Label>
                <Input
                  id="ap-sos"
                  value={profileData.sosContact}
                  onChange={(e) => setProfileData({ ...profileData, sosContact: e.target.value })}
                  placeholder="9876543210"
                />
              </div>
            </div>

            <Button type="submit" disabled={isSavingProfile}>
              {isSavingProfile ? 'Saving...' : 'Save Account Details'}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Change Password</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ap-new-pwd">New Password</Label>
                <Input
                  id="ap-new-pwd"
                  type="password"
                  value={passwordData.newPassword}
                  onChange={(e) =>
                    setPasswordData({ ...passwordData, newPassword: e.target.value })
                  }
                  placeholder="Min 6 characters"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ap-confirm-pwd">Confirm New Password</Label>
                <Input
                  id="ap-confirm-pwd"
                  type="password"
                  value={passwordData.confirmPassword}
                  onChange={(e) =>
                    setPasswordData({ ...passwordData, confirmPassword: e.target.value })
                  }
                  placeholder="Repeat new password"
                />
              </div>
            </div>
            <Button type="submit" variant="outline" disabled={isSavingPassword}>
              {isSavingPassword ? 'Updating...' : 'Update Password'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export default AdminProfile;
