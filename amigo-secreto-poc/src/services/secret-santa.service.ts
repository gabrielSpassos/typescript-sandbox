import type { Participant } from '../schemas/participants.schema.js';
import { drawSecretSanta, type DrawAssignment, type RandomIntFn } from './draw.service.js';
import type { EmailService, SendEmailInput } from './email.service.js';

export type EmailSender = Pick<EmailService, 'sendEmail'>;

export interface SecretSantaOptions {
  dryMode: boolean;
  emailService?: EmailSender;
  log?: (message: string) => void;
  randomInt?: RandomIntFn;
}

export interface SecretSantaResult {
  dryMode: boolean;
  assignments: DrawAssignment[];
  sentCount: number;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Builds the Secret Santa notification email for a single assignment.
 */
export function buildSecretSantaEmail(assignment: DrawAssignment): SendEmailInput {
  const { giver, receiver } = assignment;
  return {
    to: giver.email,
    subject: 'Your Secret Santa Draw Result',
    text: `Hello ${giver.name},\n\nYour Secret Santa match is: ${receiver.name}.\n\nKeep it a secret!`,
    html: `<p>Hello <strong>${escapeHtml(giver.name)}</strong>,</p><p>Your Secret Santa match is: <strong>${escapeHtml(receiver.name)}</strong>.</p><p>Keep it a secret!</p>`,
  };
}

/**
 * Executes a Secret Santa draw. In dry mode, pairings are logged and no
 * emails are sent. In real mode, emails are sent silently with no log output.
 */
export async function runSecretSanta(
  participants: readonly Participant[],
  options: SecretSantaOptions,
): Promise<SecretSantaResult> {
  const assignments = drawSecretSanta(participants, options.randomInt);

  if (options.dryMode) {
    const log = options.log ?? ((message: string) => console.log(message));
    for (const assignment of assignments) {
      log(
        `${assignment.giver.name} (${assignment.giver.email}) -> ${assignment.receiver.name} (${assignment.receiver.email})`,
      );
    }

    return {
      dryMode: true,
      assignments,
      sentCount: 0,
    };
  }

  if (!options.emailService) {
    throw new Error('Email service is required when dryMode is disabled');
  }

  for (const assignment of assignments) {
    await options.emailService.sendEmail(buildSecretSantaEmail(assignment));
  }

  return {
    dryMode: false,
    assignments,
    sentCount: assignments.length,
  };
}
