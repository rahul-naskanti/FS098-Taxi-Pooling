import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Upload } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Logo } from '@/components/common/Logo';
import { authService } from '@/services/authService';
import { validateEmail, validatePhone, checkPasswordStrength } from '@/utils/auth';

function Signup() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phoneNumber: '',
    password: '',
    confirmPassword: '',
    role: 'passenger',
    vehicleName: '',
    vehicleNumber: '',
    licenseNumber: '',
    availableSeats: '3',
  });

  const [errors, setErrors] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  const [serverError, setServerError] = useState('');
  const [licenseImage, setLicenseImage] = useState(null);
  const [rcDocument, setRcDocument] = useState(null);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
    if (serverError) {
      setServerError('');
    }
  };

  const handleRoleChange = (selectedRole) => {
    setFormData((prev) => ({
      ...prev,
      role: selectedRole === 'driver' ? 'driver' : 'passenger',
    }));
    setServerError('');
  };

  const validateForm = () => {
    const tempErrors = {};

    if (!formData.fullName.trim()) tempErrors.fullName = 'Full Name is required';

    if (!formData.email) {
      tempErrors.email = 'Email is required';
    } else if (!validateEmail(formData.email)) {
      tempErrors.email = 'Please enter a valid email address';
    }

    if (!formData.phoneNumber) {
      tempErrors.phoneNumber = 'Phone Number is required';
    } else if (!validatePhone(formData.phoneNumber)) {
      tempErrors.phoneNumber = 'Please enter a valid 10-digit phone number';
    }

    if (!formData.password) {
      tempErrors.password = 'Password is required';
    } else {
      const pwdStrength = checkPasswordStrength(formData.password);
      if (!pwdStrength.isValid) {
        tempErrors.password = pwdStrength.message;
      }
    }

    if (!formData.confirmPassword) {
      tempErrors.confirmPassword = 'Confirm Password is required';
    } else if (formData.password !== formData.confirmPassword) {
      tempErrors.confirmPassword = 'Passwords do not match';
    }

    if (formData.role === 'driver') {
      if (!formData.vehicleName.trim()) tempErrors.vehicleName = 'Vehicle Name is required';
      if (!formData.vehicleNumber.trim()) tempErrors.vehicleNumber = 'Vehicle Number is required';
      if (!formData.licenseNumber.trim()) tempErrors.licenseNumber = 'License Number is required';
      if (!licenseImage) tempErrors.licenseImage = 'Driving License attachment is required';

      const seats = parseInt(formData.availableSeats, 10);
      if (!formData.availableSeats) {
        tempErrors.availableSeats = 'Seats count is required';
      } else if (isNaN(seats) || seats < 1 || seats > 8) {
        tempErrors.availableSeats = 'Seats must be between 1 and 8';
      }
    }

    setErrors(tempErrors);
    return Object.keys(tempErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsLoading(true);
    setServerError('');

    let payload;
    if (formData.role === 'driver') {
      payload = new FormData();
      payload.append('fullName', formData.fullName);
      payload.append('email', formData.email);
      payload.append('phone', formData.phoneNumber);
      payload.append('password', formData.password);
      payload.append('role', formData.role);
      payload.append('vehicleName', formData.vehicleName);
      payload.append('vehicleNumber', formData.vehicleNumber);
      payload.append('licenseNumber', formData.licenseNumber);
      payload.append('availableSeats', parseInt(formData.availableSeats, 10));

      if (licenseImage) {
        payload.append('licenseImage', licenseImage);
      }
      if (rcDocument) {
        payload.append('rcDocument', rcDocument);
      }
    } else {
      payload = {
        fullName: formData.fullName,
        email: formData.email,
        phone: formData.phoneNumber,
        password: formData.password,
        role: formData.role,
      };
    }

    try {
      const data = await authService.register(payload);

      sessionStorage.setItem('token', data.token);
      sessionStorage.setItem('role', data.user.role);

      if (data.user.role === 'driver') {
        navigate('/driver');
      } else if (data.user.role === 'admin') {
        navigate('/admin');
      } else {
        navigate('/passenger');
      }
    } catch (err) {
      setServerError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <div className="mb-6">
        <Logo />
      </div>

      <Card className="w-full max-w-lg shadow-md">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">Create your account</CardTitle>
          <CardDescription>Join FS098 TaxiPool as a passenger or driver</CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          <Tabs value={formData.role} onValueChange={handleRoleChange}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="passenger">Passenger</TabsTrigger>
              <TabsTrigger value="driver">Driver</TabsTrigger>
            </TabsList>
          </Tabs>

          {serverError && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{serverError}</AlertDescription>
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="su-name">Full Name</Label>
                <Input
                  id="su-name"
                  name="fullName"
                  value={formData.fullName}
                  onChange={handleInputChange}
                  placeholder="John Doe"
                  className={errors.fullName ? 'border-destructive' : ''}
                  required
                />
                {errors.fullName && <p className="text-xs text-destructive">{errors.fullName}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="su-phone">Phone Number</Label>
                <Input
                  id="su-phone"
                  type="tel"
                  name="phoneNumber"
                  value={formData.phoneNumber}
                  onChange={handleInputChange}
                  placeholder="9876543210"
                  className={errors.phoneNumber ? 'border-destructive' : ''}
                  required
                />
                {errors.phoneNumber && <p className="text-xs text-destructive">{errors.phoneNumber}</p>}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="su-email">Email</Label>
              <Input
                id="su-email"
                type="email"
                name="email"
                value={formData.email}
                onChange={handleInputChange}
                placeholder="you@example.com"
                className={errors.email ? 'border-destructive' : ''}
                required
              />
              {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="su-pass">Password</Label>
                <Input
                  id="su-pass"
                  type="password"
                  name="password"
                  value={formData.password}
                  onChange={handleInputChange}
                  placeholder="••••••••"
                  className={errors.password ? 'border-destructive' : ''}
                  required
                />
                {errors.password && <p className="text-xs text-destructive">{errors.password}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="su-confirm">Confirm Password</Label>
                <Input
                  id="su-confirm"
                  type="password"
                  name="confirmPassword"
                  value={formData.confirmPassword}
                  onChange={handleInputChange}
                  placeholder="••••••••"
                  className={errors.confirmPassword ? 'border-destructive' : ''}
                  required
                />
                {errors.confirmPassword && (
                  <p className="text-xs text-destructive">{errors.confirmPassword}</p>
                )}
              </div>
            </div>

            {formData.role === 'driver' && (
              <div className="space-y-3 rounded-lg border bg-muted/30 p-4">
                <p className="text-sm font-semibold">Driver & Vehicle Details</p>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="su-vname">Vehicle Name</Label>
                    <Input
                      id="su-vname"
                      name="vehicleName"
                      value={formData.vehicleName}
                      onChange={handleInputChange}
                      placeholder="Maruti Swift / Honda City"
                      className={errors.vehicleName ? 'border-destructive' : ''}
                    />
                    {errors.vehicleName && (
                      <p className="text-xs text-destructive">{errors.vehicleName}</p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="su-vnum">Vehicle Number</Label>
                    <Input
                      id="su-vnum"
                      name="vehicleNumber"
                      value={formData.vehicleNumber}
                      onChange={handleInputChange}
                      placeholder="TS 09 EX 1234"
                      className={errors.vehicleNumber ? 'border-destructive' : ''}
                    />
                    {errors.vehicleNumber && (
                      <p className="text-xs text-destructive">{errors.vehicleNumber}</p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="su-lic">License Number</Label>
                    <Input
                      id="su-lic"
                      name="licenseNumber"
                      value={formData.licenseNumber}
                      onChange={handleInputChange}
                      placeholder="DL-1420110012345"
                      className={errors.licenseNumber ? 'border-destructive' : ''}
                    />
                    {errors.licenseNumber && (
                      <p className="text-xs text-destructive">{errors.licenseNumber}</p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="su-seats">Available Seats</Label>
                    <Input
                      id="su-seats"
                      type="number"
                      name="availableSeats"
                      min={1}
                      max={8}
                      value={formData.availableSeats}
                      onChange={handleInputChange}
                      className={errors.availableSeats ? 'border-destructive' : ''}
                    />
                    {errors.availableSeats && (
                      <p className="text-xs text-destructive">{errors.availableSeats}</p>
                    )}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="licenseImage">Driving License (Required)</Label>
                    <label
                      htmlFor="licenseImage"
                      className={`flex h-9 w-full cursor-pointer items-center justify-between rounded-md border bg-card px-3 text-xs shadow-xs transition-colors hover:bg-accent ${
                        errors.licenseImage ? 'border-destructive text-destructive' : 'border-input'
                      }`}
                    >
                      <span className="truncate pr-2">
                        {licenseImage ? licenseImage.name : 'Choose License File'}
                      </span>
                      <Upload className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    </label>
                    <input
                      id="licenseImage"
                      type="file"
                      name="licenseImage"
                      accept=".jpg,.jpeg,.png,.pdf"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0] || null;
                        setLicenseImage(file);
                        if (errors.licenseImage) {
                          setErrors((prev) => ({ ...prev, licenseImage: '' }));
                        }
                      }}
                    />
                    {errors.licenseImage && (
                      <p className="text-xs text-destructive">{errors.licenseImage}</p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="rcDocument">Vehicle RC (Optional)</Label>
                    <label
                      htmlFor="rcDocument"
                      className="flex h-9 w-full cursor-pointer items-center justify-between rounded-md border border-input bg-card px-3 text-xs shadow-xs transition-colors hover:bg-accent"
                    >
                      <span className="truncate pr-2">
                        {rcDocument ? rcDocument.name : 'Choose RC File'}
                      </span>
                      <Upload className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    </label>
                    <input
                      id="rcDocument"
                      type="file"
                      name="rcDocument"
                      accept=".jpg,.jpeg,.png,.pdf"
                      className="hidden"
                      onChange={(e) => setRcDocument(e.target.files?.[0] || null)}
                    />
                  </div>
                </div>
              </div>
            )}

            <Button
              type="submit"
              className="w-full"
              disabled={isLoading || Object.keys(errors).some((k) => errors[k])}
            >
              {isLoading
                ? 'Creating Account...'
                : `Create ${formData.role === 'driver' ? 'Driver' : 'Passenger'} Account`}
            </Button>
          </form>

          <p className="text-center text-sm text-muted-foreground">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-foreground underline underline-offset-4">
              Sign in
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export default Signup;
