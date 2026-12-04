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
    subject: 'Amigo Secreto Familia Passos',
    text: [
      `Olá, ${giver.name}!`,
      '',
      'Os tambores rufaram e o sorteio do Amigo Secreto da Família Passos está oficializado!',
      '',
      `🎁 Seu amigo secreto é: >>> ${receiver.name} <<<`,
      '',
      'Agora é missão secreta: guarde esse nome a sete chaves e não deixe escapar nem uma pista!',
      '',
      'Lembrete: o limite do presente é de R$ 100,00 — mas lembre-se que o mais importante é a companhia de estarmos juntos!',
    ].join('\n'),
    html: [
      '<div style="font-family: Arial, sans-serif; color: #1f2937; line-height: 1.6; max-width: 520px;">',
      `  <p>Olá, <strong>${escapeHtml(giver.name)}</strong>!</p>`,
      '  <p>Os tambores rufaram e o sorteio do <strong>Amigo Secreto da Família Passos</strong> está oficializado!</p>',
      '  <div style="margin: 20px 0; padding: 16px 20px; background-color: #fef2f2; border: 2px dashed #dc2626; border-radius: 10px; text-align: center;">',
      '    <div style="font-size: 14px; color: #7f1d1d; margin-bottom: 6px;">🎁 Seu amigo secreto é:</div>',
      `    <div style="font-size: 26px; font-weight: bold; color: #b91c1c; letter-spacing: 0.5px;">${escapeHtml(receiver.name)}</div>`,
      '  </div>',
      '  <p>Agora é missão secreta: guarde esse nome a sete chaves e não deixe escapar nem uma pista!</p>',
      '  <p><strong>Lembrete:</strong> o limite do presente é de <strong>R$ 100,00</strong> — mas o que realmente importa é a nossa companhia e estarmos juntos!</p>',
      '</div>',
    ].join('\n'),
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
