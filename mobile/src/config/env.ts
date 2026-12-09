import { z } from 'zod';

const schema = z.object({
  apiUrl: z
    .string()
    .url()
    .refine((u) => /^https?:\/\//.test(u), 'must start with http:// or https://')
    .transform((u) => u.replace(/\/+$/, '')),
});

// EXPO_PUBLIC_* must be referenced statically so Metro can inline it.
const parsed = schema.safeParse({ apiUrl: process.env.EXPO_PUBLIC_API_URL });

if (!parsed.success) {
  throw new Error(
    `Invalid app environment: ${parsed.error.issues.map((i) => i.message).join('; ')}. ` +
      'Copy .env.example to .env and set EXPO_PUBLIC_API_URL.',
  );
}

export const env = parsed.data;
