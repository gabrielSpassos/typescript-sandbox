import dotenv from 'dotenv';
import { z } from 'zod';

const DISPLAY_NAME_EMAIL_REGEX = /^[^<>]+\s+<([^<>]+)>$/;

/**
 * Validates both plain addresses (`user@example.com`) and RFC 5322
 * display-name addresses (`Sender Name <user@example.com>`).
 */
export function isValidSenderAddress(value: string): boolean {
  const trimmed = value.trim();
  if (z.email().safeParse(trimmed).success) {
    return true;
  }

  const match = DISPLAY_NAME_EMAIL_REGEX.exec(trimmed);
  if (!match?.[1]) {
    return false;
  }

  return z.email().safeParse(match[1].trim()).success;
}

const envSchema = z.object({
  PORT: z.preprocess(
    (val) => (val === '' || val === undefined ? undefined : val),
    z.coerce.number().int().positive('PORT must be a positive integer').default(3000),
  ),
  RESEND_API_KEY: z.string().trim().min(1, 'RESEND_API_KEY is required'),
  EMAIL_FROM: z
    .string()
    .trim()
    .min(1, 'EMAIL_FROM is required')
    .refine(isValidSenderAddress, {
      message: 'EMAIL_FROM must be a valid email or "Name <email@domain.com>"',
    }),
});

export type Env = z.infer<typeof envSchema>;

/**
 * Parses and validates an environment record without side effects.
 */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const formattedIssues = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${formattedIssues}`);
  }

  return parsed.data;
}

/**
 * Loads `.env` into `process.env` and validates required environment variables.
 */
export function loadEnv(envPath?: string): Env {
  dotenv.config(envPath ? { path: envPath, quiet: true } : { quiet: true });
  return parseEnv(process.env);
}
