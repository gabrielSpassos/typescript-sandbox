import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_SUBJECT,
  DEFAULT_TEXT,
  parseCliArgs,
  runSendEmailCli,
} from '../../src/scripts/send-email.js';
import type { SendEmailInput } from '../../src/schemas/email.schema.js';
import { EmailProviderError } from '../../src/services/email.service.js';

describe('send-email CLI', () => {
  it('parses --to with default subject and text', () => {
    const parsed = parseCliArgs(['--to', 'user@example.com']);
    assert.deepEqual(parsed, {
      kind: 'send',
      payload: {
        to: 'user@example.com',
        subject: DEFAULT_SUBJECT,
        text: DEFAULT_TEXT,
      },
    });
  });

  it('parses custom --subject and --html flags without injecting default text', () => {
    const parsed = parseCliArgs([
      '--to',
      'user@example.com',
      '--subject',
      'Custom Subject',
      '--html',
      '<b>Hi</b>',
    ]);
    assert.deepEqual(parsed, {
      kind: 'send',
      payload: {
        to: 'user@example.com',
        subject: 'Custom Subject',
        html: '<b>Hi</b>',
      },
    });
  });

  it('returns help result for --help', () => {
    assert.deepEqual(parseCliArgs(['--help']), { kind: 'help' });
    assert.deepEqual(parseCliArgs(['-h']), { kind: 'help' });
  });

  it('throws when --to is missing or invalid', () => {
    assert.throws(() => parseCliArgs([]), /Invalid CLI arguments/);
    assert.throws(() => parseCliArgs(['--to', 'not-an-email']), /Invalid CLI arguments/);
  });

  it('prints usage and exits 0 on --help', async () => {
    const out: string[] = [];
    const err: string[] = [];

    const code = await runSendEmailCli(['--help'], {
      stdout: (msg) => out.push(msg),
      stderr: (msg) => err.push(msg),
    });

    assert.equal(code, 0);
    assert.equal(err.length, 0);
    assert.match(out.join('\n'), /Usage: npm run send-email/);
  });

  it('sends an email using injected dependencies and returns 0', async () => {
    const out: string[] = [];
    const err: string[] = [];
    const sent: SendEmailInput[] = [];

    const code = await runSendEmailCli(['--to', 'user@example.com', '--subject', 'CLI Test'], {
      loadEnv: () => ({
        PORT: 3000,
        RESEND_API_KEY: 're_test',
        EMAIL_FROM: 'onboarding@resend.dev',
      }),
      createEmailService: () => ({
        async sendEmail(input) {
          sent.push(input);
          return { id: 'cli_msg_1' };
        },
      }),
      stdout: (msg) => out.push(msg),
      stderr: (msg) => err.push(msg),
    });

    assert.equal(code, 0);
    assert.equal(err.length, 0);
    assert.equal(sent.length, 1);
    assert.equal(sent[0]?.to, 'user@example.com');
    assert.match(out.join('\n'), /cli_msg_1/);
  });

  it('returns 1 when arguments are invalid or sending fails', async () => {
    const errInvalid: string[] = [];
    const invalidCode = await runSendEmailCli([], {
      stderr: (msg) => errInvalid.push(msg),
    });
    assert.equal(invalidCode, 1);
    assert.match(errInvalid.join('\n'), /Invalid CLI arguments/);

    const errProvider: string[] = [];
    const failedCode = await runSendEmailCli(['--to', 'user@example.com'], {
      loadEnv: () => ({
        PORT: 3000,
        RESEND_API_KEY: 're_test',
        EMAIL_FROM: 'onboarding@resend.dev',
      }),
      createEmailService: () => ({
        async sendEmail() {
          throw new EmailProviderError('Invalid API key', 401);
        },
      }),
      stderr: (msg) => errProvider.push(msg),
    });
    assert.equal(failedCode, 1);
    assert.match(errProvider.join('\n'), /Invalid API key/);
  });
});
