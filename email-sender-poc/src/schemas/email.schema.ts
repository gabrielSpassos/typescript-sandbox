import { z } from 'zod';

export const emailPayloadSchema = z
  .object({
    to: z.string().trim().pipe(z.email('Recipient "to" must be a valid email address')),
    subject: z.string().trim().min(1, 'Subject is required'),
    text: z.string().trim().min(1, 'Text body cannot be empty when provided').optional(),
    html: z.string().trim().min(1, 'HTML body cannot be empty when provided').optional(),
  })
  .refine((data) => Boolean(data.text || data.html), {
    message: 'Either "text" or "html" content must be provided',
    path: ['text'],
  });

export type SendEmailInput = z.infer<typeof emailPayloadSchema>;
