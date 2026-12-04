import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_INPUT_PATH, parseCliArgs, runDrawCli } from '../../src/scripts/draw.js';
import type { Participant } from '../../src/schemas/participants.schema.js';
import { EmailProviderError, type SendEmailInput } from '../../src/services/email.service.js';

const SAMPLE_PARTICIPANTS: Participant[] = [
  { name: 'Alice', email: 'alice@example.com' },
  { name: 'Bob', email: 'bob@example.com' },
  { name: 'Charlie', email: 'charlie@example.com' },
];

describe('draw CLI', () => {
  it('parses default arguments and flags', () => {
    assert.deepEqual(parseCliArgs([], {}), {
      kind: 'run',
      inputPath: DEFAULT_INPUT_PATH,
      dryMode: false,
    });

    assert.deepEqual(parseCliArgs(['--dry-mode', '--input', 'custom.json'], {}), {
      kind: 'run',
      inputPath: 'custom.json',
      dryMode: true,
    });
  });

  it('supports npm_config_dry_mode when invoked via `npm run draw --dry-mode`', () => {
    assert.deepEqual(parseCliArgs([], { npm_config_dry_mode: 'true' }), {
      kind: 'run',
      inputPath: DEFAULT_INPUT_PATH,
      dryMode: true,
    });
  });

  it('returns help result for --help and -h', () => {
    assert.deepEqual(parseCliArgs(['--help'], {}), { kind: 'help' });
    assert.deepEqual(parseCliArgs(['-h'], {}), { kind: 'help' });
  });

  it('throws on unknown flags or empty --input', () => {
    assert.throws(() => parseCliArgs(['--unknown'], {}));
    assert.throws(() => parseCliArgs(['--input', '   '], {}), /--input path cannot be empty/);
  });

  it('prints usage and returns 0 on --help', async () => {
    const out: string[] = [];
    const err: string[] = [];

    const code = await runDrawCli(['--help'], {
      stdout: (msg) => out.push(msg),
      stderr: (msg) => err.push(msg),
    });

    assert.equal(code, 0);
    assert.equal(err.length, 0);
    assert.match(out.join('\n'), /Usage: npm run draw/);
  });

  it('logs pairings and sends zero emails in --dry-mode without loading env', async () => {
    const out: string[] = [];
    const err: string[] = [];
    let envLoaded = false;
    let emailServiceCreated = false;

    const code = await runDrawCli(['--dry-mode'], {
      env: {},
      loadParticipants: async () => SAMPLE_PARTICIPANTS,
      loadEnv: () => {
        envLoaded = true;
        throw new Error('Should not load env in dry mode');
      },
      createEmailService: () => {
        emailServiceCreated = true;
        throw new Error('Should not create email service in dry mode');
      },
      stdout: (msg) => out.push(msg),
      stderr: (msg) => err.push(msg),
    });

    assert.equal(code, 0);
    assert.equal(err.length, 0);
    assert.equal(envLoaded, false);
    assert.equal(emailServiceCreated, false);
    assert.equal(out.length, SAMPLE_PARTICIPANTS.length);
    for (const line of out) {
      assert.match(line, /^.+ \(.+\) -> .+ \(.+\)$/);
    }
  });

  it('sends emails silently with zero stdout logs in real mode', async () => {
    const out: string[] = [];
    const err: string[] = [];
    const sent: SendEmailInput[] = [];

    const code = await runDrawCli([], {
      env: {},
      loadParticipants: async () => SAMPLE_PARTICIPANTS,
      loadEnv: () => ({
        RESEND_API_KEY: 're_test',
        EMAIL_FROM: 'onboarding@resend.dev',
      }),
      createEmailService: () => ({
        async sendEmail(input) {
          sent.push(input);
          return { id: `msg_${sent.length}` };
        },
      }),
      stdout: (msg) => out.push(msg),
      stderr: (msg) => err.push(msg),
    });

    assert.equal(code, 0);
    assert.equal(out.length, 0);
    assert.equal(err.length, 0);
    assert.equal(sent.length, SAMPLE_PARTICIPANTS.length);
  });

  it('returns 1 when arguments are invalid or email delivery fails', async () => {
    const errArgs: string[] = [];
    const argCode = await runDrawCli(['--invalid-flag'], {
      stderr: (msg) => errArgs.push(msg),
    });
    assert.equal(argCode, 1);
    assert.ok(errArgs.length > 0);

    const errSend: string[] = [];
    const outSend: string[] = [];
    const sendCode = await runDrawCli([], {
      env: {},
      loadParticipants: async () => SAMPLE_PARTICIPANTS,
      loadEnv: () => ({
        RESEND_API_KEY: 're_test',
        EMAIL_FROM: 'onboarding@resend.dev',
      }),
      createEmailService: () => ({
        async sendEmail() {
          throw new EmailProviderError('Invalid API key', 401);
        },
      }),
      stdout: (msg) => outSend.push(msg),
      stderr: (msg) => errSend.push(msg),
    });
    assert.equal(sendCode, 1);
    assert.equal(outSend.length, 0);
    assert.match(errSend.join('\n'), /Invalid API key/);
  });
});
