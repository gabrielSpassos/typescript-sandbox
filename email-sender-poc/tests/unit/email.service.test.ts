import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { CreateEmailOptions } from 'resend';
import {
  EmailProviderError,
  EmailService,
  type EmailClient,
} from '../../src/services/email.service.js';

describe('EmailService', () => {
  it('sends a text email using defaultFrom and returns the message id', async () => {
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
      defaultFrom: 'Email POC <onboarding@resend.dev>',
    });

    const result = await service.sendEmail({
      to: 'recipient@example.com',
      subject: 'Test Subject',
      text: 'Plain text body',
    });

    assert.deepEqual(result, { id: 'email_123' });
    assert.equal(capturedPayloads.length, 1);
    assert.deepEqual(capturedPayloads[0], {
      from: 'Email POC <onboarding@resend.dev>',
      to: 'recipient@example.com',
      subject: 'Test Subject',
      text: 'Plain text body',
    });
  });

  it('sends an html email with optional text fallback', async () => {
    const capturedPayloads: CreateEmailOptions[] = [];
    const mockClient: EmailClient = {
      emails: {
        async send(payload) {
          capturedPayloads.push(payload);
          return { data: { id: 'email_456' }, error: null };
        },
      },
    };

    const service = new EmailService({
      client: mockClient,
      defaultFrom: 'onboarding@resend.dev',
    });

    const result = await service.sendEmail({
      to: 'recipient@example.com',
      subject: 'HTML Test',
      html: '<p>Hello</p>',
      text: 'Hello',
    });

    assert.deepEqual(result, { id: 'email_456' });
    assert.deepEqual(capturedPayloads[0], {
      from: 'onboarding@resend.dev',
      to: 'recipient@example.com',
      subject: 'HTML Test',
      html: '<p>Hello</p>',
      text: 'Hello',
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
