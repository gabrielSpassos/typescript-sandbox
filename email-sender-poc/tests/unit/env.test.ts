import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { isValidSenderAddress, loadEnv, parseEnv } from '../../src/config/env.js';

describe('env configuration', () => {
  it('parses valid environment variables and defaults PORT to 3000', () => {
    const env = parseEnv({
      RESEND_API_KEY: 're_test_123',
      EMAIL_FROM: 'onboarding@resend.dev',
    });

    assert.deepEqual(env, {
      PORT: 3000,
      RESEND_API_KEY: 're_test_123',
      EMAIL_FROM: 'onboarding@resend.dev',
    });
  });

  it('coerces PORT and falls back to default when PORT is empty string', () => {
    const customPortEnv = parseEnv({
      PORT: '8080',
      RESEND_API_KEY: 're_test_123',
      EMAIL_FROM: 'onboarding@resend.dev',
    });
    assert.equal(customPortEnv.PORT, 8080);

    const emptyPortEnv = parseEnv({
      PORT: '',
      RESEND_API_KEY: 're_test_123',
      EMAIL_FROM: 'onboarding@resend.dev',
    });
    assert.equal(emptyPortEnv.PORT, 3000);
  });

  it('accepts both plain and display-name EMAIL_FROM formats', () => {
    assert.equal(isValidSenderAddress('onboarding@resend.dev'), true);
    assert.equal(isValidSenderAddress('Email POC <onboarding@resend.dev>'), true);
    assert.equal(isValidSenderAddress('not-an-email'), false);
    assert.equal(isValidSenderAddress('Broken <not-an-email>'), false);

    const env = parseEnv({
      RESEND_API_KEY: 're_test_123',
      EMAIL_FROM: 'Email POC <onboarding@resend.dev>',
    });
    assert.equal(env.EMAIL_FROM, 'Email POC <onboarding@resend.dev>');
  });

  it('throws descriptive errors on missing or invalid variables', () => {
    assert.throws(
      () => parseEnv({ EMAIL_FROM: 'onboarding@resend.dev' }),
      /RESEND_API_KEY/,
    );

    assert.throws(
      () => parseEnv({ RESEND_API_KEY: '   ', EMAIL_FROM: 'onboarding@resend.dev' }),
      /RESEND_API_KEY/,
    );

    assert.throws(
      () => parseEnv({ RESEND_API_KEY: 're_test_123', EMAIL_FROM: 'invalid' }),
      /EMAIL_FROM/,
    );

    assert.throws(
      () =>
        parseEnv({
          PORT: '0',
          RESEND_API_KEY: 're_test_123',
          EMAIL_FROM: 'onboarding@resend.dev',
        }),
      /PORT/,
    );
  });

  it('loads variables from a .env file via loadEnv()', () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'email-sender-env-'));
    const envFile = join(tempDir, '.env');
    const prevEnv = {
      PORT: process.env.PORT,
      RESEND_API_KEY: process.env.RESEND_API_KEY,
      EMAIL_FROM: process.env.EMAIL_FROM,
    };

    delete process.env.PORT;
    delete process.env.RESEND_API_KEY;
    delete process.env.EMAIL_FROM;

    try {
      writeFileSync(
        envFile,
        'PORT=4123\nRESEND_API_KEY=re_from_file\nEMAIL_FROM=Sender <sender@example.com>\n',
        'utf8',
      );

      const loaded = loadEnv(envFile);
      assert.deepEqual(loaded, {
        PORT: 4123,
        RESEND_API_KEY: 're_from_file',
        EMAIL_FROM: 'Sender <sender@example.com>',
      });
    } finally {
      for (const [key, value] of Object.entries(prevEnv)) {
        if (value === undefined) {
          delete process.env[key];
        } else {
          process.env[key] = value;
        }
      }
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
