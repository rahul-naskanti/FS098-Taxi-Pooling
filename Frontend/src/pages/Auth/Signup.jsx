import React, { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Car,
  Check,
  Eye,
  EyeOff,
  FileText,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { Logo } from '@/components/common/Logo';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { authService } from '@/services/authService';
import {
  checkPasswordStrength,
  getPasswordRequirements,
  validateDocumentFile,
  validateEmail,
  validatePhone,
} from '@/utils/auth';

const STEP_ONE_FIELDS = new Set(['fullName', 'email', 'phone', 'password']);

const formatFileSize = (bytes) => {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const PasswordRequirementsPanel = ({ password }) => {
  const requirements = getPasswordRequirements(password);
  return (
    <div
      className="rounded-lg border border-border/80 bg-muted/40 p-3 text-xs"
      aria-live="polite"
    >
      <p className="mb-2 font-medium text-foreground">Password requirements</p>
      <ul className="space-y-1.5">
        {requirements.map((req) => (
          <li
            key={req.id}
            className={`flex items-center gap-2 transition-colors ${
              req.met ? 'text-emerald-700 dark:text-emerald-400' : 'text-muted-foreground'
            }`}
          >
            <span
              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                req.met
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-muted-foreground/40 bg-background'
              }`}
            >
              {req.met ? <Check className="h-2.5 w-2.5" /> : null}
            </span>
            <span>{req.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};

const DocumentUploadField = ({
  id,
  label,
  required = false,
  file,
  error,
  inputRef,
  onSelect,
  onRemove,
  hint,
}) => {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={id}>
          {label} {required ? <span className="text-destructive">*</span> : <span className="text-xs font-normal text-muted-foreground">(Optional)</span>}
        </Label>
      </div>

      <input
        ref={inputRef}
        id={id}
        type="file"
        accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
        className="sr-only"
        onChange={(e) => {
          const picked = e.target.files?.[0] || null;
          if (picked) {
            onSelect(picked);
          }
          e.target.value = '';
        }}
      />

      {file ? (
        <div
          className={`flex items-center justify-between gap-3 rounded-lg border p-3 ${
            error ? 'border-destructive bg-destructive/5' : 'border-border bg-muted/30'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
              <FileText className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-foreground" title={file.name}>
                {file.name}
              </p>
              <p className="text-xs text-muted-foreground">{formatFileSize(file.size)}</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => inputRef.current?.click()}
            >
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              Replace
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={onRemove}
              aria-label={`Remove ${label}`}
            >
              <Trash2 className="mr-1 h-3.5 w-3.5" />
              Remove
            </Button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className={`flex w-full items-center justify-between gap-3 rounded-lg border border-dashed px-4 py-3 text-left transition-colors hover:border-primary/70 hover:bg-muted/40 ${
            error ? 'border-destructive bg-destructive/5' : 'border-border bg-background'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
              <Upload className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">Choose file to upload</p>
              <p className="text-xs text-muted-foreground">{hint}</p>
            </div>
          </div>
          <span className="shrink-0 text-xs font-medium text-primary">Browse</span>
        </button>
      )}

      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
};

export default function Signup() {
  const navigate = useNavigate();
  const [role, setRole] = useState('passenger');
  const [driverStep, setDriverStep] = useState(1);
  const [showPassword, setShowPassword] = useState(false);

  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    vehicleName: '',
    vehicleNumber: '',
    licenseNumber: '',
  });

  const [files, setFiles] = useState({
    licenseImage: null,
    rcDocument: null,
  });

  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [loading, setLoading] = useState(false);

  const licenseInputRef = useRef(null);
  const rcInputRef = useRef(null);

  const clearFieldError = (field) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleFieldChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    clearFieldError(field);
    if (apiError) setApiError('');
  };

  const handleRoleChange = (nextRole) => {
    setRole(nextRole);
    setDriverStep(1);
    setErrors({});
    setApiError('');
  };

  const handleFileSelect = (field, pickedFile) => {
    const check = validateDocumentFile(pickedFile);
    setFiles((prev) => ({ ...prev, [field]: pickedFile }));
    if (!check.isValid) {
      setErrors((prev) => ({ ...prev, [field]: check.message }));
    } else {
      clearFieldError(field);
    }
    if (apiError) setApiError('');
  };

  const handleFileRemove = (field) => {
    setFiles((prev) => ({ ...prev, [field]: null }));
    if (field === 'rcDocument') {
      clearFieldError('rcDocument');
    } else if (field === 'licenseImage') {
      setErrors((prev) => ({
        ...prev,
        licenseImage: 'Driving license upload is required.',
      }));
    }
    if (apiError) setApiError('');
  };

  const validateAccountStep = () => {
    const nextErrors = {};
    const trimmedName = formData.fullName.trim();
    const trimmedEmail = formData.email.trim();
    const trimmedPhone = formData.phone.trim();

    if (!trimmedName) {
      nextErrors.fullName = 'Full name is required.';
    } else if (trimmedName.length < 2) {
      nextErrors.fullName = 'Full name must be at least 2 characters.';
    } else if (trimmedName.length > 100) {
      nextErrors.fullName = 'Full name cannot exceed 100 characters.';
    }

    if (!trimmedEmail) {
      nextErrors.email = 'Email address is required.';
    } else if (!validateEmail(trimmedEmail)) {
      nextErrors.email = 'Please enter a valid email address.';
    }

    if (!trimmedPhone) {
      nextErrors.phone = 'Phone number is required.';
    } else if (!validatePhone(trimmedPhone)) {
      nextErrors.phone = 'Enter a valid 10-digit Indian mobile number (starts with 6-9).';
    }

    const pwCheck = checkPasswordStrength(formData.password);
    if (!pwCheck.isValid) {
      nextErrors.password = pwCheck.message;
    }

    return nextErrors;
  };

  const validateDriverStepTwo = () => {
    const nextErrors = {};

    if (!formData.vehicleName.trim()) {
      nextErrors.vehicleName = 'Vehicle make and model is required.';
    }
    if (!formData.vehicleNumber.trim()) {
      nextErrors.vehicleNumber = 'Vehicle registration number is required.';
    }
    if (!formData.licenseNumber.trim()) {
      nextErrors.licenseNumber = 'Driving license number is required.';
    }

    if (!files.licenseImage) {
      nextErrors.licenseImage = 'Driving license upload is required.';
    } else {
      const licenseCheck = validateDocumentFile(files.licenseImage);
      if (!licenseCheck.isValid) {
        nextErrors.licenseImage = licenseCheck.message;
      }
    }

    if (files.rcDocument) {
      const rcCheck = validateDocumentFile(files.rcDocument);
      if (!rcCheck.isValid) {
        nextErrors.rcDocument = rcCheck.message;
      }
    }

    return nextErrors;
  };

  const handleContinueToStepTwo = () => {
    setApiError('');
    const stepOneErrors = validateAccountStep();
    if (Object.keys(stepOneErrors).length > 0) {
      setErrors((prev) => ({ ...prev, ...stepOneErrors }));
      return;
    }
    setErrors({});
    setDriverStep(2);
  };

  const handleBackToStepOne = () => {
    setApiError('');
    setDriverStep(1);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError('');

    if (role === 'driver' && driverStep === 1) {
      handleContinueToStepTwo();
      return;
    }

    const accountErrors = validateAccountStep();
    const vehicleErrors = role === 'driver' ? validateDriverStepTwo() : {};
    const combinedErrors = { ...accountErrors, ...vehicleErrors };

    if (Object.keys(combinedErrors).length > 0) {
      setErrors(combinedErrors);
      if (role === 'driver' && Object.keys(accountErrors).length > 0) {
        setDriverStep(1);
      }
      return;
    }

    setErrors({});
    setLoading(true);

    try {
      let payload;
      if (role === 'passenger') {
        payload = {
          fullName: formData.fullName.trim(),
          email: formData.email.trim(),
          phone: formData.phone.trim(),
          password: formData.password,
          role: 'passenger',
        };
      } else {
        const fd = new FormData();
        fd.append('fullName', formData.fullName.trim());
        fd.append('email', formData.email.trim());
        fd.append('phone', formData.phone.trim());
        fd.append('password', formData.password);
        fd.append('role', 'driver');
        fd.append('vehicleName', formData.vehicleName.trim());
        fd.append('vehicleNumber', formData.vehicleNumber.trim());
        fd.append('licenseNumber', formData.licenseNumber.trim());
        fd.append('licenseImage', files.licenseImage);
        if (files.rcDocument) {
          fd.append('rcDocument', files.rcDocument);
        }
        payload = fd;
      }

      const data = await authService.register(payload);

      if (data.token && data.user) {
        sessionStorage.setItem('token', data.token);
        sessionStorage.setItem('role', data.user.role);
      }

      const assignedRole = data.user?.role || role;
      if (assignedRole === 'driver') {
        navigate('/driver');
      } else if (assignedRole === 'admin') {
        navigate('/admin');
      } else {
        navigate('/passenger');
      }
    } catch (err) {
      if (Array.isArray(err.errors) && err.errors.length > 0) {
        const mapped = {};
        let hasStepOneServerError = false;
        err.errors.forEach(({ field, message }) => {
          if (field && message && !mapped[field]) {
            mapped[field] = message;
            if (STEP_ONE_FIELDS.has(field)) {
              hasStepOneServerError = true;
            }
          }
        });
        if (Object.keys(mapped).length > 0) {
          setErrors(mapped);
          if (role === 'driver' && hasStepOneServerError) {
            setDriverStep(1);
          }
        }
      } else if (
        err.message &&
        err.message.toLowerCase().includes('email') &&
        err.message.toLowerCase().includes('exist')
      ) {
        setErrors({ email: err.message });
        if (role === 'driver') {
          setDriverStep(1);
        }
      }
      setApiError(err.message || 'Registration failed. Please verify your details.');
    } finally {
      setLoading(false);
    }
  };

  const renderAccountFields = () => (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="fullName">
            Full Name <span className="text-destructive">*</span>
          </Label>
          <Input
            id="fullName"
            type="text"
            placeholder="Aarav Sharma"
            value={formData.fullName}
            onChange={(e) => handleFieldChange('fullName', e.target.value)}
            aria-invalid={Boolean(errors.fullName)}
          />
          {errors.fullName ? (
            <p className="text-xs text-destructive">{errors.fullName}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="phone">
            Phone Number <span className="text-destructive">*</span>
          </Label>
          <Input
            id="phone"
            type="tel"
            placeholder="+91 9876543210"
            value={formData.phone}
            onChange={(e) => handleFieldChange('phone', e.target.value)}
            aria-invalid={Boolean(errors.phone)}
          />
          {errors.phone ? <p className="text-xs text-destructive">{errors.phone}</p> : null}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="email">
          Email <span className="text-destructive">*</span>
        </Label>
        <Input
          id="email"
          type="email"
          placeholder="you@company.com"
          value={formData.email}
          onChange={(e) => handleFieldChange('email', e.target.value)}
          aria-invalid={Boolean(errors.email)}
        />
        {errors.email ? <p className="text-xs text-destructive">{errors.email}</p> : null}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="password">
          Password <span className="text-destructive">*</span>
        </Label>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:items-start">
          <div className="space-y-1.5">
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Create a strong password"
                className="pr-10"
                value={formData.password}
                onChange={(e) => handleFieldChange('password', e.target.value)}
                aria-invalid={Boolean(errors.password)}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password ? (
              <p className="text-xs text-destructive">{errors.password}</p>
            ) : null}
          </div>

          <PasswordRequirementsPanel password={formData.password} />
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-background via-background to-muted/40 px-4 py-10">
      <div className="mb-6">
        <Logo size="lg" />
      </div>

      <Card className="w-full max-w-2xl shadow-lg">
        <CardHeader className="text-center">
          <CardTitle className="font-heading text-2xl">Create your TaxiPool account</CardTitle>
          <CardDescription>
            {role === 'passenger'
              ? 'Sign up with your basic account details. You can add work details, saved routes, and emergency contacts anytime in Profile.'
              : driverStep === 1
                ? 'Step 1 of 2 — Enter your account details to register as a verified driver.'
                : 'Step 2 of 2 — Add your vehicle details and upload your driving license.'}
          </CardDescription>
        </CardHeader>

        <CardContent>
          <Tabs value={role} onValueChange={handleRoleChange} className="mb-6">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="passenger" className="gap-2">
                <User className="h-4 w-4" />
                Passenger
              </TabsTrigger>
              <TabsTrigger value="driver" className="gap-2">
                <Car className="h-4 w-4" />
                Driver
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {role === 'driver' ? (
            <div className="mb-6 flex items-center gap-2 rounded-lg border border-border/80 bg-muted/30 p-2 text-xs font-medium">
              <button
                type="button"
                onClick={() => setDriverStep(1)}
                className={`flex flex-1 items-center justify-center gap-2 rounded-md px-3 py-2 transition-colors ${
                  driverStep === 1
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${
                    driverStep === 1
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-emerald-600 text-white'
                  }`}
                >
                  {driverStep > 1 ? <Check className="h-3 w-3" /> : '1'}
                </span>
                <span>Account Details</span>
              </button>

              <div className="h-px w-4 bg-border" />

              <button
                type="button"
                onClick={() => {
                  if (driverStep === 1) {
                    handleContinueToStepTwo();
                  }
                }}
                className={`flex flex-1 items-center justify-center gap-2 rounded-md px-3 py-2 transition-colors ${
                  driverStep === 2
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${
                    driverStep === 2
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground'
                  }`}
                >
                  2
                </span>
                <span>Vehicle & Documents</span>
              </button>
            </div>
          ) : null}

          {apiError ? (
            <Alert variant="destructive" className="mb-4">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{apiError}</AlertDescription>
            </Alert>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            {role === 'passenger' ? (
              <>
                {renderAccountFields()}
                <Button type="submit" className="w-full" size="lg" disabled={loading}>
                  {loading ? 'Creating account...' : 'Create Passenger Account'}
                </Button>
              </>
            ) : driverStep === 1 ? (
              <>
                {renderAccountFields()}
                <Button
                  type="button"
                  className="w-full"
                  size="lg"
                  onClick={handleContinueToStepTwo}
                >
                  Continue to Vehicle & Documents
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </>
            ) : (
              <>
                <div className="rounded-lg border border-border/80 bg-muted/20 p-4 space-y-4">
                  <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                    <ShieldCheck className="h-4 w-4 text-primary" />
                    <span>Vehicle Information & Verification Documents</span>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="vehicleName">
                        Vehicle Make and Model <span className="text-destructive">*</span>
                      </Label>
                      <Input
                        id="vehicleName"
                        type="text"
                        placeholder="e.g. Maruti Swift Dzire"
                        value={formData.vehicleName}
                        onChange={(e) => handleFieldChange('vehicleName', e.target.value)}
                        aria-invalid={Boolean(errors.vehicleName)}
                      />
                      {errors.vehicleName ? (
                        <p className="text-xs text-destructive">{errors.vehicleName}</p>
                      ) : null}
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="vehicleNumber">
                        Vehicle Registration Number <span className="text-destructive">*</span>
                      </Label>
                      <Input
                        id="vehicleNumber"
                        type="text"
                        placeholder="e.g. KA01AB1234"
                        value={formData.vehicleNumber}
                        onChange={(e) => handleFieldChange('vehicleNumber', e.target.value)}
                        aria-invalid={Boolean(errors.vehicleNumber)}
                      />
                      {errors.vehicleNumber ? (
                        <p className="text-xs text-destructive">{errors.vehicleNumber}</p>
                      ) : null}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="licenseNumber">
                      Driving License Number <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="licenseNumber"
                      type="text"
                      placeholder="e.g. KA01 20220012345"
                      value={formData.licenseNumber}
                      onChange={(e) => handleFieldChange('licenseNumber', e.target.value)}
                      aria-invalid={Boolean(errors.licenseNumber)}
                    />
                    {errors.licenseNumber ? (
                      <p className="text-xs text-destructive">{errors.licenseNumber}</p>
                    ) : null}
                  </div>

                  <div className="space-y-4 pt-1">
                    <DocumentUploadField
                      id="licenseImage"
                      label="Driving License Upload"
                      required
                      file={files.licenseImage}
                      error={errors.licenseImage}
                      inputRef={licenseInputRef}
                      onSelect={(file) => handleFileSelect('licenseImage', file)}
                      onRemove={() => handleFileRemove('licenseImage')}
                      hint="Accepted formats: JPG, JPEG, PNG, or PDF (max 5 MB)"
                    />

                    <DocumentUploadField
                      id="rcDocument"
                      label="Vehicle Registration Certificate (RC)"
                      required={false}
                      file={files.rcDocument}
                      error={errors.rcDocument}
                      inputRef={rcInputRef}
                      onSelect={(file) => handleFileSelect('rcDocument', file)}
                      onRemove={() => handleFileRemove('rcDocument')}
                      hint="Optional now — JPG, JPEG, PNG, or PDF (max 5 MB)"
                    />
                  </div>

                  <p className="text-xs text-muted-foreground">
                    You will choose the number of available passenger seats each time you create a ride.
                  </p>
                </div>

                <div className="flex flex-col-reverse gap-3 sm:flex-row">
                  <Button
                    type="button"
                    variant="outline"
                    className="sm:w-40"
                    size="lg"
                    onClick={handleBackToStepOne}
                    disabled={loading}
                  >
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    Back
                  </Button>
                  <Button type="submit" className="flex-1" size="lg" disabled={loading}>
                    {loading ? 'Submitting application...' : 'Submit Driver Registration'}
                  </Button>
                </div>
              </>
            )}
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            Already have an account?{' '}
            <Link to="/login" className="font-medium text-primary hover:underline">
              Sign in
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
