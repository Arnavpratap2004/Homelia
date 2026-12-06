import { z } from 'zod';

export const emailField = z.string().trim().toLowerCase().max(254).email('Enter a valid email address');

// bcrypt only reads the first 72 bytes, so longer passwords would be silently truncated
export const passwordField = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be 72 characters or fewer');

export const phoneField = z
  .string()
  .trim()
  .regex(/^\+?[0-9][0-9\s-]{8,15}[0-9]$/, 'Enter a valid phone number');

export const nameField = z.string().trim().min(2, 'Name must be at least 2 characters').max(100);

export const companyField = z.string().trim().max(150);

// 15-character GSTIN: state code, PAN, entity number, "Z", checksum
export const gstinField = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, 'Enter a valid 15-character GSTIN');

/** Optional text that treats "" as "not provided" */
export const optionalText = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess(value => (typeof value === 'string' && value.trim() === '' ? undefined : value), schema.optional());

// Addresses are stored as JSON; keep them to a small flat object of short values
export const addressField = z
  .record(z.string().max(40), z.union([z.string().max(300), z.number(), z.boolean(), z.null()]))
  .refine(value => Object.keys(value).length <= 20, 'Address has too many fields');

export const notesField = z.string().trim().max(2000);
