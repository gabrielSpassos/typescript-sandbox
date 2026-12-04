import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import type { CreateEmailOptions } from 'resend';
import { runDrawCli } from '../../src/scripts/draw.js';
import { EmailService, type EmailClient } from '../../src/services/email.service.js';

const PARTICIPANTS_MAP: Record<string, string> = {
  Alice: 'alice@example.com',
  Bob: 'bob@example.com',
  Charlie: 'charlie@example.com',
  Diana: 'diana@example.com',
  Eduardo: 'eduardo@example.com',
  Fiona: 'fiona@example.com',
};

const MATCH_TEXT_REGEX = /Seu amigo secreto é:\s*>>>\s*(.+?)\s*<<</;
const DRY_LOG_REGEX = /^(.+) \(([^)]+)\) -> (.+) \(([^)]+)\)$/;

function assertCompleteBijection(
  pairings: Array<{ giver: string; receiver: string }>,
  expectedNames: string[],
): void {
  assert.equal(pairings.length, expectedNames.length);

  const expectedSet = new Set(expectedNames);
  const seenGivers = new Set<string>();
  const seenReceivers = new Set<string>();

  for (const { giver, receiver } of pairings) {
    assert.ok(expectedSet.has(giver), `Unexpected giver: ${giver}`);
    assert.ok(expectedSet.has(receiver), `Unexpected receiver: ${receiver}`);
    assert.notEqual(giver, receiver, `${giver} should not draw themselves`);
    assert.equal(seenGivers.has(giver), false, `Duplicate giver: ${giver}`);
    assert.equal(seenReceivers.has(receiver), false, `Duplicate receiver: ${receiver}`);

    seenGivers.add(giver);
    seenReceivers.add(receiver);
  }

  assert.equal(seenGivers.size, expectedNames.length, 'Some givers are missing');
  assert.equal(seenReceivers.size, expectedNames.length, 'Some receivers are missing');
}

describe('Secret Santa integration (100-run verification)', () => {
  it('draws every participant exactly once with no missing items across 100 real-mode runs and emits zero logs', async () => {
    const tempDir = await mkdtemp(join(tmpdir(), 'amigo-secreto-real-'));
    const inputFile = join(tempDir, 'participants.json');
    await writeFile(inputFile, JSON.stringify(PARTICIPANTS_MAP), 'utf8');

    try {
      const emailToName = new Map(
        Object.entries(PARTICIPANTS_MAP).map(([name, email]) => [email, name]),
      );
      const expectedNames = Object.keys(PARTICIPANTS_MAP);

      for (let run = 1; run <= 100; run += 1) {
        const sentPayloads: CreateEmailOptions[] = [];
        const stdoutLogs: string[] = [];
        const stderrLogs: string[] = [];

        const mockClient: EmailClient = {
          emails: {
            async send(payload) {
              sentPayloads.push(payload);
              return { data: { id: `run_${run}_msg_${sentPayloads.length}` }, error: null };
            },
          },
        };

        const exitCode = await runDrawCli(['--input', inputFile], {
          env: {},
          loadEnv: () => ({
            RESEND_API_KEY: 're_integration_test',
            EMAIL_FROM: 'Secret Santa <onboarding@resend.dev>',
          }),
          createEmailService: (env) =>
            new EmailService({
              client: mockClient,
              defaultFrom: env.EMAIL_FROM,
            }),
          stdout: (msg) => stdoutLogs.push(msg),
          stderr: (msg) => stderrLogs.push(msg),
        });

        assert.equal(exitCode, 0, `Run ${run} failed`);
        assert.equal(stdoutLogs.length, 0, `Run ${run} should emit zero stdout logs in real mode`);
        assert.equal(stderrLogs.length, 0, `Run ${run} emitted unexpected stderr logs`);

        const pairings = sentPayloads.map((payload) => {
          const recipientEmail = Array.isArray(payload.to) ? payload.to[0] : payload.to;
          const giver = emailToName.get(recipientEmail ?? '');
          assert.ok(giver, `Run ${run}: unknown recipient email ${String(recipientEmail)}`);

          const textBody = payload.text ?? '';
          const match = MATCH_TEXT_REGEX.exec(textBody);
          assert.ok(match?.[1], `Run ${run}: email body missing Secret Santa match`);

          return {
            giver,
            receiver: match[1].trim(),
          };
        });

        assertCompleteBijection(pairings, expectedNames);
      }
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  it('draws every participant exactly once across 100 dry-mode runs with logs and zero emails sent', async () => {
    const tempDir = await mkdtemp(join(tmpdir(), 'amigo-secreto-dry-'));
    const inputFile = join(tempDir, 'participants.json');
    await writeFile(inputFile, JSON.stringify(PARTICIPANTS_MAP), 'utf8');

    try {
      const expectedNames = Object.keys(PARTICIPANTS_MAP);

      for (let run = 1; run <= 100; run += 1) {
        const stdoutLogs: string[] = [];
        const stderrLogs: string[] = [];
        let emailClientCalls = 0;

        const exitCode = await runDrawCli(['--dry-mode', '--input', inputFile], {
          env: {},
          createEmailService: () => {
            emailClientCalls += 1;
            throw new Error('Email service must not be called in dry mode');
          },
          stdout: (msg) => stdoutLogs.push(msg),
          stderr: (msg) => stderrLogs.push(msg),
        });

        assert.equal(exitCode, 0, `Dry run ${run} failed`);
        assert.equal(emailClientCalls, 0, `Dry run ${run} attempted to create email service`);
        assert.equal(stderrLogs.length, 0, `Dry run ${run} emitted unexpected stderr logs`);

        const pairings = stdoutLogs.map((line) => {
          const match = DRY_LOG_REGEX.exec(line);
          assert.ok(match?.[1] && match[3], `Dry run ${run}: invalid log format "${line}"`);
          return {
            giver: match[1],
            receiver: match[3],
          };
        });

        assertCompleteBijection(pairings, expectedNames);
      }
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });
});
