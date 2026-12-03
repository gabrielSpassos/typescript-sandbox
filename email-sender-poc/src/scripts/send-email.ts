import { realpathSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { Resend } from 'resend';
import { loadEnv, type Env } from '../config/env.js';
import { emailPayloadSchema, type SendEmailInput } from '../schemas/email.schema.js';
import { EmailService } from '../services/email.service.js';

export const DEFAULT_SUBJECT = 'Test email from email-sender-poc';
export const DEFAULT_TEXT = 'Hello! This is a test email sent from email-sender-poc.';

export const CLI_USAGE = `Usage: npm run send-email -- --to <email> [options]

Options:
  --to <email>       Recipient email address (required)
  --subject <text>   Email subject (default: "${DEFAULT_SUBJECT}")
  --text <text>      Plain text body
  --html <html>      HTML body
  -h, --help         Show this help message`;

export type ParsedCliResult =
  | { kind: 'help' }
  | { kind: 'send'; payload: SendEmailInput };

/**
 * Parses and validates CLI flags for the email-sending script.
 */
export function parseCliArgs(argv: string[]): ParsedCliResult {
  const { values } = parseArgs({
    args: argv,
    options: {
      to: { type: 'string' },
      subject: { type: 'string' },
      text: { type: 'string' },
      html: { type: 'string' },
      help: { type: 'boolean', short: 'h', default: false },
    },
    strict: true,
    allowPositionals: false,
  });

  if (values.help) {
    return { kind: 'help' };
  }

  const candidate = {
    to: values.to ?? '',
    subject: values.subject ?? DEFAULT_SUBJECT,
    ...(values.text !== undefined ? { text: values.text } : {}),
    ...(values.html !== undefined ? { html: values.html } : {}),
    ...(values.text === undefined && values.html === undefined ? { text: DEFAULT_TEXT } : {}),
  };

  const parsed = emailPayloadSchema.safeParse(candidate);
  if (!parsed.success) {
    const details = parsed.error.issues.map((issue) => issue.message).join('; ');
    throw new Error(`Invalid CLI arguments: ${details}`);
  }

  return { kind: 'send', payload: parsed.data };
}

export interface CliDependencies {
  loadEnv?: () => Env;
  createEmailService?: (env: Env) => Pick<EmailService, 'sendEmail'>;
  stdout?: (message: string) => void;
  stderr?: (message: string) => void;
}

/**
 * Executes the CLI flow and returns a process exit code.
 */
export async function runSendEmailCli(argv: string[], deps: CliDependencies = {}): Promise<number> {
  const stdout = deps.stdout ?? ((msg: string) => console.log(msg));
  const stderr = deps.stderr ?? ((msg: string) => console.error(msg));

  let parsed: ParsedCliResult;
  try {
    parsed = parseCliArgs(argv);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to parse CLI arguments';
    stderr(message);
    stderr('');
    stderr(CLI_USAGE);
    return 1;
  }

  if (parsed.kind === 'help') {
    stdout(CLI_USAGE);
    return 0;
  }

  try {
    const env = (deps.loadEnv ?? loadEnv)();
    const emailService =
      deps.createEmailService?.(env) ??
      new EmailService({
        client: new Resend(env.RESEND_API_KEY),
        defaultFrom: env.EMAIL_FROM,
      });

    const result = await emailService.sendEmail(parsed.payload);
    stdout(`Email sent successfully to ${parsed.payload.to} (id: ${result.id})`);
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unexpected error while sending email';
    stderr(`Failed to send email: ${message}`);
    return 1;
  }
}

function isExecutedDirectly(): boolean {
  const entryPath = process.argv[1];
  if (!entryPath) {
    return false;
  }

  try {
    const resolvedEntry = realpathSync(resolve(entryPath));
    const currentFile = realpathSync(fileURLToPath(import.meta.url));
    return pathToFileURL(resolvedEntry).href === pathToFileURL(currentFile).href;
  } catch {
    return false;
  }
}

if (isExecutedDirectly()) {
  const exitCode = await runSendEmailCli(process.argv.slice(2));
  process.exit(exitCode);
}
