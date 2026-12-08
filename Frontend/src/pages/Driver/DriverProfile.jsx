import React, { useState, useEffect, useRef } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  Plus,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { userService } from '@/services/userService';
import { rideService } from '@/services/rideService';
import { validateDocumentFile, validatePhone } from '@/utils/auth';

function DriverProfile() {
  const outletContext = useOutletContext() || {};
  const [isLoading, setIsLoading] = useState(true);

  const [profile, setProfile] = useState({
    id: '',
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
    rejectionReason: '',
    isVerified: false,
    verifiedAt: null,
    verificationHistory: [],
    averageRating: null,
    reviewCount: 0,
  });

  const [docFiles, setDocFiles] = useState({
    licenseImage: null,
    rcDocument: null,
    idProof: null,
  });
  const [docErrors, setDocErrors] = useState({});
  const [uploadingDocs, setUploadingDocs] = useState(false);
  const [reviews, setReviews] = useState([]);

  const licenseInputRef = useRef(null);
  const rcInputRef = useRef(null);
  const idProofInputRef = useRef(null);

  const [preferredRoutes, setPreferredRoutes] = useState([
    { id: 1, pickup: 'Ameerpet', dropoff: 'Hitech City' },
    { id: 2, pickup: 'Madhapur', dropoff: 'Ameerpet' },
  ]);

  const [newRoutePickup, setNewRoutePickup] = useState('');
  const [newRouteDropoff, setNewRouteDropoff] = useState('');
  const [showAddRouteForm, setShowAddRouteForm] = useState(false);
  const [formErrors, setFormErrors] = useState({});

  const loadProfileAndDocs = async () => {
    try {
      const data = await userService.getCurrentUser();
      if (data.success && data.user) {
        const u = data.user;
        const driverId = u._id || u.id;
        let docHistory = u.verificationHistory || [];
        let verifiedAt = u.verifiedAt || null;
        let rejectionReason = u.rejectionReason || '';

        if (driverId) {
          try {
            const [docRes, revRes] = await Promise.all([
              rideService.getDriverDocuments(driverId),
              rideService.getDriverReviews(driverId),
            ]);
            if (docRes.success) {
              docHistory = docRes.verificationHistory || docHistory;
              verifiedAt = docRes.verifiedAt || verifiedAt;
              rejectionReason = docRes.rejectionReason || rejectionReason;
            }
            if (revRes.success) {
              setReviews(revRes.reviews || []);
              u.averageRating = revRes.averageRating;
              u.reviewCount = revRes.reviewCount;
            }
          } catch {
            // fallback to user record fields
          }
        }

        setProfile({
          id: driverId,
          name: u.fullName || '',
          email: u.email || '',
          phone: u.phone || '',
          company: u.company || '',
          vehicleName: u.vehicleName || '',
          vehicleNumber: u.vehicleNumber || '',
          licenseNumber: u.licenseNumber || '',
          availableSeats: String(u.availableSeats || 0),
          sosContact: u.sosContact || '',
          verificationStatus: u.verificationStatus || 'pending',
          rejectionReason,
          isVerified: Boolean(u.isVerified || u.verificationStatus === 'verified'),
          verifiedAt,
          verificationHistory: docHistory,
          averageRating: u.averageRating ?? null,
          reviewCount: Number(u.reviewCount) || 0,
        });
      }
    } catch (err) {
      console.error('Error fetching driver profile:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadProfileAndDocs();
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

  const handlePickDoc = (field, pickedFile) => {
    if (!pickedFile) return;
    const check = validateDocumentFile(pickedFile);
    setDocFiles((prev) => ({ ...prev, [field]: pickedFile }));
    setDocErrors((prev) => ({ ...prev, [field]: check.isValid ? '' : check.message }));
  };

  const handleUploadDocuments = async (e) => {
    e.preventDefault();
    if (!docFiles.licenseImage && !docFiles.rcDocument && !docFiles.idProof) {
      toast.error('Select at least one document to upload for review.');
      return;
    }

    const nextErrs = {};
    ['licenseImage', 'rcDocument', 'idProof'].forEach((k) => {
      if (docFiles[k]) {
        const chk = validateDocumentFile(docFiles[k]);
        if (!chk.isValid) nextErrs[k] = chk.message;
      }
    });
    if (Object.keys(nextErrs).length > 0) {
      setDocErrors(nextErrs);
      return;
    }

    const fd = new FormData();
    if (docFiles.licenseImage) fd.append('licenseImage', docFiles.licenseImage);
    if (docFiles.rcDocument) fd.append('rcDocument', docFiles.rcDocument);
    if (docFiles.idProof) fd.append('idProof', docFiles.idProof);

    setUploadingDocs(true);
    try {
      const res = await rideService.uploadDriverDocuments(fd);
      if (res.success) {
        toast.success('Documents submitted! Your verification is now pending admin review.');
        setDocFiles({ licenseImage: null, rcDocument: null, idProof: null });
        setDocErrors({});
        await loadProfileAndDocs();
      }
    } catch (err) {
      toast.error(err.message || 'Failed to upload documents');
    } finally {
      setUploadingDocs(false);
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
        {profile.verificationStatus === 'rejected' ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              <p className="font-semibold">Driver Verification Rejected</p>
              <p className="mt-1">
                {profile.rejectionReason ||
                  'Your submitted documents did not pass review. Please upload updated documents below to resubmit.'}
              </p>
            </AlertDescription>
          </Alert>
        ) : profile.verificationStatus === 'pending' ? (
          <Alert>
            <Clock className="h-4 w-4" />
            <AlertDescription>
              Your driver documents are currently <strong>pending verification</strong> by an
              administrator. You can publish rides once verified.
            </AlertDescription>
          </Alert>
        ) : (
          <Alert className="border-emerald-500/40 bg-emerald-500/10">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <AlertDescription>
              Your driver account is <strong>verified</strong>
              {profile.verifiedAt
                ? ` (approved on ${new Date(profile.verifiedAt).toLocaleDateString()})`
                : ''}.
            </AlertDescription>
          </Alert>
        )}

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
                <Input id="dp-email" type="email" value={profile.email} disabled />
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
                <Label htmlFor="dp-vname">Vehicle Make and Model</Label>
                <Input
                  id="dp-vname"
                  value={profile.vehicleName}
                  onChange={(e) => setProfile({ ...profile, vehicleName: e.target.value })}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="dp-vnum">Vehicle Registration Number</Label>
                <Input
                  id="dp-vnum"
                  value={profile.vehicleNumber}
                  onChange={(e) => setProfile({ ...profile, vehicleNumber: e.target.value })}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="dp-lic">Driving License Number</Label>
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
                  value={
                    profile.availableSeats === 0 || profile.availableSeats === '0'
                      ? ''
                      : profile.availableSeats
                  }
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

        {/* Document Upload / Resubmission for Verification */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Verification Documents & Resubmission
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-xs text-muted-foreground">
              Upload or replace documents (JPG, JPEG, PNG, or PDF up to 5 MB). Submitting new
              documents queues your profile for admin review.
            </p>
            <form onSubmit={handleUploadDocuments} className="space-y-3">
              {[
                { key: 'licenseImage', label: 'Driving License', ref: licenseInputRef },
                { key: 'rcDocument', label: 'Vehicle Registration Certificate (RC)', ref: rcInputRef },
                { key: 'idProof', label: 'Government ID Proof (Optional)', ref: idProofInputRef },
              ].map((doc) => (
                <div key={doc.key} className="space-y-1">
                  <input
                    ref={doc.ref}
                    type="file"
                    accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                    className="sr-only"
                    onChange={(e) => {
                      handlePickDoc(doc.key, e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm">
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="h-4 w-4 shrink-0 text-primary" />
                      <div className="min-w-0">
                        <p className="font-medium">{doc.label}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {docFiles[doc.key] ? docFiles[doc.key].name : 'No new file selected'}
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => doc.ref.current?.click()}
                      >
                        <Upload className="mr-1.5 h-3.5 w-3.5" />
                        {docFiles[doc.key] ? 'Replace' : 'Select File'}
                      </Button>
                      {docFiles[doc.key] ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setDocFiles((p) => ({ ...p, [doc.key]: null }));
                            setDocErrors((p) => ({ ...p, [doc.key]: '' }));
                          }}
                        >
                          Remove
                        </Button>
                      ) : null}
                    </div>
                  </div>
                  {docErrors[doc.key] ? (
                    <p className="text-xs text-destructive">{docErrors[doc.key]}</p>
                  ) : null}
                </div>
              ))}
              <Button type="submit" disabled={uploadingDocs}>
                {uploadingDocs ? 'Uploading for Review...' : 'Submit Documents for Review'}
              </Button>
            </form>

            {profile.verificationHistory.length > 0 && (
              <div className="border-t pt-3 space-y-2">
                <p className="text-xs font-semibold text-muted-foreground">Verification History</p>
                {profile.verificationHistory.slice().reverse().map((h, i) => (
                  <div key={i} className="rounded-md bg-muted/40 p-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold capitalize">{h.status}</span>
                      <span className="text-muted-foreground">
                        {h.timestamp ? new Date(h.timestamp).toLocaleString() : ''}
                      </span>
                    </div>
                    {h.reason ? <p className="mt-0.5 text-muted-foreground">{h.reason}</p> : null}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Passenger Reviews</CardTitle>
            {profile.reviewCount > 0 && typeof profile.averageRating === 'number' ? (
              <div className="flex items-center gap-1.5 text-sm font-semibold">
                <Star className="h-4 w-4 fill-primary text-primary" />
                <span>{profile.averageRating.toFixed(1)}</span>
                <span className="text-xs font-normal text-muted-foreground">
                  ({profile.reviewCount} {profile.reviewCount === 1 ? 'review' : 'reviews'})
                </span>
              </div>
            ) : (
              <Badge variant="outline">Unrated</Badge>
            )}
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            {reviews.length === 0 ? (
              <p>No passenger reviews yet (unrated).</p>
            ) : (
              reviews.map((rev) => (
                <div key={rev._id} className="rounded-lg border p-3 text-foreground">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{rev.passengerName}</span>
                    <span className="inline-flex items-center gap-1 text-xs">
                      <Star className="h-3.5 w-3.5 fill-primary text-primary" />
                      {rev.rating}/5 ·{' '}
                      {rev.createdAt ? new Date(rev.createdAt).toLocaleDateString() : ''}
                    </span>
                  </div>
                  {rev.review ? <p className="mt-1 text-muted-foreground">{rev.review}</p> : null}
                </div>
              ))
            )}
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
