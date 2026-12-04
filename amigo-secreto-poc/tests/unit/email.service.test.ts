import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { CreateEmailOptions } from 'resend';
import {
  EmailProviderError,
  EmailService,
  type EmailClient,
} from '../../src/services/email.service.js';

describe('EmailService', () => {
  it('sends an email using defaultFrom and returns the message id', async () => {
    const capturedPayloads: CreateEmailOptions[] = [];
    const mockClient: EmailClient = {
      emails: {
        async send(payload) {
          capturedPayloads.push(payload);
          return { data: { id: 'email_123' }, error: null };
        },
      },
    };

    const service = new EmailService({
      client: mockClient,
      defaultFrom: 'Secret Santa <onboarding@resend.dev>',
    });

    const result = await service.sendEmail({
      to: 'recipient@example.com',
      subject: 'Your Secret Santa Draw Result',
      text: 'Your match is Bob.',
      html: '<p>Your match is Bob.</p>',
    });

    assert.deepEqual(result, { id: 'email_123' });
    assert.equal(capturedPayloads.length, 1);
    assert.deepEqual(capturedPayloads[0], {
      from: 'Secret Santa <onboarding@resend.dev>',
      to: 'recipient@example.com',
      subject: 'Your Secret Santa Draw Result',
      html: '<p>Your match is Bob.</p>',
      text: 'Your match is Bob.',
    });
  });

  it('throws EmailProviderError when the SDK returns an error object', async () => {
    const mockClient: EmailClient = {
      emails: {
        async send() {
          return {
            data: null,
            error: { message: 'Sandbox restriction', statusCode: 403 },
          };
        },
      },
    };

    const service = new EmailService({
      client: mockClient,
      defaultFrom: 'onboarding@resend.dev',
    });

    await assert.rejects(
      () =>
        service.sendEmail({
          to: 'other@example.com',
          subject: 'Hi',
          text: 'Test',
        }),
      (err: unknown) => {
        assert.ok(err instanceof EmailProviderError);
        assert.equal(err.message, 'Sandbox restriction');
        assert.equal(err.statusCode, 403);
        return true;
      },
    );
  });

  it('wraps unexpected thrown SDK errors into EmailProviderError', async () => {
    const mockClient: EmailClient = {
      emails: {
        async send() {
          throw new Error('Network timeout');
        },
      },
    };

    const service = new EmailService({
      client: mockClient,
      defaultFrom: 'onboarding@resend.dev',
    });

    await assert.rejects(
      () =>
        service.sendEmail({
          to: 'user@example.com',
          subject: 'Hi',
          text: 'Test',
        }),
      (err: unknown) => {
        assert.ok(err instanceof EmailProviderError);
        assert.equal(err.message, 'Network timeout');
        return true;
      },
    );
  });

  it('throws EmailProviderError when response data has no id', async () => {
    const mockClient: EmailClient = {
      emails: {
        async send() {
          return { data: null, error: null };
        },
      },
    };

    const service = new EmailService({
      client: mockClient,
      defaultFrom: 'onboarding@resend.dev',
    });

    await assert.rejects(
      () =>
        service.sendEmail({
          to: 'user@example.com',
          subject: 'Hi',
          text: 'Test',
        }),
      EmailProviderError,
    );
  });
});
