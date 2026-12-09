import { z } from 'zod';

// Limits mirror backend/app/schemas/auth.py. Keep them in sync.
export const USERNAME_MIN = 3;
export const USERNAME_MAX = 24;
export const NAME_MAX = 50;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;
export const OTP_LENGTH = 6;

const email = z.string().trim().min(1, 'Enter your email').email('Enter a valid email address');
const password = z
  .string()
  .min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters`)
  .max(PASSWORD_MAX, `Use at most ${PASSWORD_MAX} characters`)
  .refine((v) => v.trim().length > 0, 'Password cannot be only spaces');
const name = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `Enter your ${label}`)
    .max(NAME_MAX, `Use at most ${NAME_MAX} characters`);

export const signInSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password'),
});

export const signUpSchema = z.object({
  firstName: name('first name'),
  lastName: name('last name'),
  username: z
    .string()
    .trim()
    .min(USERNAME_MIN, `Use at least ${USERNAME_MIN} characters`)
    .max(USERNAME_MAX, `Use at most ${USERNAME_MAX} characters`)
    .regex(/^[A-Za-z0-9_]+$/, 'Use letters, numbers and underscores only'),
  email,
  password,
});

export const resetRequestSchema = z.object({
  identifier: z.string().trim().min(3, 'Enter your email or username'),
});

export const resetSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(new RegExp(`^\\d{${OTP_LENGTH}}$`), `Enter the ${OTP_LENGTH}-digit code`),
  newPassword: password,
});

export type SignInValues = z.infer<typeof signInSchema>;
export type SignUpValues = z.infer<typeof signUpSchema>;
export type ResetRequestValues = z.infer<typeof resetRequestSchema>;
export type ResetValues = z.infer<typeof resetSchema>;

export type PasswordStrength = { score: 0 | 1 | 2 | 3; label: string };

/** Heuristic hint only (length and character variety). The server enforces the real rule. */
export function passwordStrength(value: string): PasswordStrength {
  if (value.length === 0) return { score: 0, label: '' };
  let points = 0;
  if (value.length >= PASSWORD_MIN) points += 1;
  if (value.length >= 12) points += 1;
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) points += 1;
  if (/\d/.test(value) && /[^A-Za-z0-9]/.test(value)) points += 1;
  if (value.length < PASSWORD_MIN) return { score: 1, label: 'Too short' };
  if (points <= 1) return { score: 1, label: 'Weak' };
  if (points <= 2) return { score: 2, label: 'Okay' };
  return { score: 3, label: 'Strong' };
}
