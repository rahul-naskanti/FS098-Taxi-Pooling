export const isTokenExpired = (token) => {
  if (!token) return true;
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    if (!payload.exp) return false;
    const now = Math.floor(Date.now() / 1000);
    return payload.exp < now;
  } catch (e) {
    return true;
  }
};

export const validateEmail = (email) => {
  const re = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  return re.test(String(email).trim().toLowerCase());
};

export const validatePhone = (phone) => {
  const cleanPhone = String(phone || '').replace(/[\s-()]/g, '');
  const re = /^(?:\+?91)?[6-9]\d{9}$/;
  return re.test(cleanPhone);
};

export const getPasswordRequirements = (password = '') => [
  { id: 'length', label: 'At least 6 characters', met: password.length >= 6 },
  { id: 'letter', label: 'At least one letter (A-Z, a-z)', met: /[a-zA-Z]/.test(password) },
  { id: 'number', label: 'At least one number (0-9)', met: /\d/.test(password) },
  {
    id: 'special',
    label: 'At least one special character (!@#$...)',
    met: /[!@#$%^&*(),.?":{}|<>]/.test(password),
  },
];

export const checkPasswordStrength = (password) => {
  if (!password) return { isValid: false, message: 'Password is required' };
  if (password.length < 6) return { isValid: false, message: 'Password must be at least 6 characters' };

  const hasLetter = /[a-zA-Z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasSpecial = /[!@#$%^&*(),.?":{}|<>]/.test(password);

  if (!hasLetter || !hasNumber || !hasSpecial) {
    return {
      isValid: false,
      message: 'Password must contain letters, numbers, and special characters',
    };
  }
  return { isValid: true, message: '' };
};

export const MAX_DOCUMENT_SIZE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_DOCUMENT_MIME_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'application/pdf',
];

export const validateDocumentFile = (file) => {
  if (!file) return { isValid: false, message: 'File is required' };

  const hasValidExt = /\.(jpe?g|png|pdf)$/i.test(file.name || '');
  const hasValidMime =
    !file.type || ALLOWED_DOCUMENT_MIME_TYPES.includes(file.type.toLowerCase());

  if (!hasValidExt || !hasValidMime) {
    return {
      isValid: false,
      message: 'Invalid file format. Only JPG, JPEG, PNG, and PDF files are allowed.',
    };
  }

  if (file.size === 0) {
    return { isValid: false, message: 'Selected file is empty.' };
  }

  if (file.size > MAX_DOCUMENT_SIZE_BYTES) {
    return {
      isValid: false,
      message: 'File size must be 5 MB or less.',
    };
  }

  return { isValid: true, message: '' };
};
