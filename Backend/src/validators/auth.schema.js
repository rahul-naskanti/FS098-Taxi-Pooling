const { z } = require('zod');

const PHONE_REGEX = /^(?:\+?91)?[6-9]\d{9}$/;

const registerSchema = z.object({
  fullName: z
    .string({ required_error: 'Full name is required' })
    .trim()
    .min(2, 'Full name must be at least 2 characters')
    .max(100, 'Full name must be under 100 characters'),
  email: z
    .string({ required_error: 'Email is required' })
    .trim()
    .lowercase()
    .email('Invalid email address format'),
  phone: z
    .string({ required_error: 'Phone number is required' })
    .trim()
    .min(1, 'Phone number is required')
    .refine(
      (val) => PHONE_REGEX.test(val.replace(/[\s-()]/g, '')),
      'Please enter a valid 10-digit phone number'
    ),
  password: z
    .string({ required_error: 'Password is required' })
    .min(6, 'Password must be at least 6 characters long'),
  role: z
    .enum(['passenger', 'driver'], { invalid_type_error: 'Role must be passenger or driver' })
    .optional()
    .default('passenger'),
  company: z.string().trim().optional(),
  sosContact: z.string().trim().optional(),
  vehicleName: z.string().trim().optional(),
  vehicleNumber: z.string().trim().optional(),
  licenseNumber: z.string().trim().optional(),
  availableSeats: z.union([z.number(), z.string()]).optional()
})
  .strict({ message: 'Unexpected extra fields submitted during registration' })
  .superRefine((data, ctx) => {
    if (data.role === 'driver') {
      if (!data.vehicleName || !data.vehicleName.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['vehicleName'],
          message: 'Vehicle make and model is required'
        });
      }
      if (!data.vehicleNumber || !data.vehicleNumber.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['vehicleNumber'],
          message: 'Vehicle registration number is required'
        });
      }
      if (!data.licenseNumber || !data.licenseNumber.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['licenseNumber'],
          message: 'Driving license number is required'
        });
      }
    }
  });

const loginSchema = z.object({
  email: z.string({ required_error: 'Email is required' }).trim().lowercase().email('Invalid email address format'),
  password: z.string({ required_error: 'Password is required' }).min(1, 'Password cannot be empty')
}).strict({ message: 'Unexpected extra fields submitted during login' });

module.exports = {
  registerSchema,
  loginSchema
};
