import { z } from 'zod';

export interface Participant {
  name: string;
  email: string;
}

const participantEntrySchema = z.object({
  name: z.string().trim().min(1, 'Participant name cannot be empty'),
  email: z.string().trim().pipe(z.email('Participant email must be a valid email address')),
});

const rawParticipantsMapSchema = z.record(z.string(), z.string(), {
  message: 'Participants input must be a JSON object mapping name to email',
});

/**
 * Validates and normalizes a `{ [name]: email }` participants map.
 */
export function parseParticipantsMap(input: unknown): Participant[] {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Invalid participants map: input must be a JSON object mapping name to email');
  }

  const recordResult = rawParticipantsMapSchema.safeParse(input);
  if (!recordResult.success) {
    const details = recordResult.error.issues.map((issue) => issue.message).join('; ');
    throw new Error(`Invalid participants map: ${details}`);
  }

  const participants: Participant[] = [];
  const seenNames = new Set<string>();
  const seenEmails = new Set<string>();

  for (const [rawName, rawEmail] of Object.entries(recordResult.data)) {
    const entryResult = participantEntrySchema.safeParse({ name: rawName, email: rawEmail });
    if (!entryResult.success) {
      const details = entryResult.error.issues.map((issue) => issue.message).join('; ');
      throw new Error(`Invalid participant "${rawName}": ${details}`);
    }

    const { name, email } = entryResult.data;
    const normalizedName = name.toLowerCase();
    if (seenNames.has(normalizedName)) {
      throw new Error(`Invalid participants map: duplicate participant name "${name}"`);
    }
    seenNames.add(normalizedName);

    const normalizedEmail = email.toLowerCase();
    if (seenEmails.has(normalizedEmail)) {
      throw new Error(`Invalid participants map: duplicate email "${email}"`);
    }
    seenEmails.add(normalizedEmail);

    participants.push({ name, email });
  }

  if (participants.length < 2) {
    throw new Error('Invalid participants map: at least 2 participants are required');
  }

  return participants;
}
