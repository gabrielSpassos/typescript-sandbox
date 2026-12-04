import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isValidSenderAddress, parseEnv } from '../../src/config/env.js';

describe('env configuration', () => {
  it('parses valid environment variables with plain EMAIL_FROM', () => {
    const env = parseEnv({
      RESEND_API_KEY: 're_test_123',
      EMAIL_FROM: 'onboarding@resend.dev',
    });

    assert.deepEqual(env, {
      RESEND_API_KEY: 're_test_123',
      EMAIL_FROM: 'onboarding@resend.dev',
    });
  });

  it('accepts RFC 5322 display-name EMAIL_FROM format', () => {
    assert.equal(isValidSenderAddress('Secret Santa <onboarding@resend.dev>'), true);
    assert.equal(isValidSenderAddress('invalid-sender'), false);

    const env = parseEnv({
      RESEND_API_KEY: '  re_test_123  ',
      EMAIL_FROM: '  Secret Santa <onboarding@resend.dev>  ',
    });

    assert.equal(env.RESEND_API_KEY, 're_test_123');
    assert.equal(env.EMAIL_FROM, 'Secret Santa <onboarding@resend.dev>');
  });

  it('throws when RESEND_API_KEY is missing or empty', () => {
    assert.throws(
      () => parseEnv({ EMAIL_FROM: 'onboarding@resend.dev' }),
      /Invalid environment configuration/,
    );
    assert.throws(
      () => parseEnv({ RESEND_API_KEY: '   ', EMAIL_FROM: 'onboarding@resend.dev' }),
      /RESEND_API_KEY is required/,
    );
  });

  it('throws when EMAIL_FROM is missing or invalid', () => {
    assert.throws(
      () => parseEnv({ RESEND_API_KEY: 're_test_123' }),
      /Invalid environment configuration/,
    );
    assert.throws(
      () => parseEnv({ RESEND_API_KEY: 're_test_123', EMAIL_FROM: 'not-an-email' }),
      /EMAIL_FROM must be a valid email/,
    );
  });
});
