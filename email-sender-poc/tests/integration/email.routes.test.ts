import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../../src/app.js';
import type { SendEmailInput } from '../../src/schemas/email.schema.js';
import { EmailProviderError } from '../../src/services/email.service.js';

describe('HTTP API integration tests', () => {
  let server: http.Server;
  let baseUrl: string;
  let sendEmailHandler: (input: SendEmailInput) => Promise<{ id: string }>;

  before(async () => {
    sendEmailHandler = async () => ({ id: 'default_id' });

    const app = createApp({
      emailService: {
        sendEmail: (input) => sendEmailHandler(input),
      },
    });

    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });

    const address = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('GET /health returns 200 ok', async () => {
    const response = await fetch(`${baseUrl}/health`);
    const body = (await response.json()) as { status: string };

    assert.equal(response.status, 200);
    assert.deepEqual(body, { status: 'ok' });
  });

  it('POST /send-email sends a text email and returns 200 with message id', async () => {
    const received: SendEmailInput[] = [];
    sendEmailHandler = async (input) => {
      received.push(input);
      return { id: 'msg_text_123' };
    };

    const response = await fetch(`${baseUrl}/send-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: 'recipient@example.com',
        subject: 'Integration Test',
        text: 'Hello from integration test',
      }),
    });
    const body = (await response.json()) as { success: boolean; id: string };

    assert.equal(response.status, 200);
    assert.deepEqual(body, { success: true, id: 'msg_text_123' });
    assert.deepEqual(received, [
      {
        to: 'recipient@example.com',
        subject: 'Integration Test',
        text: 'Hello from integration test',
      },
    ]);
  });

  it('POST /send-email sends an html email and returns 200 with message id', async () => {
    sendEmailHandler = async () => ({ id: 'msg_html_456' });

    const response = await fetch(`${baseUrl}/send-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: 'recipient@example.com',
        subject: 'HTML Integration Test',
        html: '<h1>Hello</h1>',
      }),
    });
    const body = (await response.json()) as { success: boolean; id: string };

    assert.equal(response.status, 200);
    assert.deepEqual(body, { success: true, id: 'msg_html_456' });
  });

  it('POST /send-email returns 400 on validation errors', async () => {
    const response = await fetch(`${baseUrl}/send-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: 'not-an-email',
        subject: '   ',
      }),
    });
    const body = (await response.json()) as {
      success: boolean;
      error: string;
      details: Array<{ field: string; message: string }>;
    };

    assert.equal(response.status, 400);
    assert.equal(body.success, false);
    assert.equal(body.error, 'Validation failed');
    assert.ok(Array.isArray(body.details));
    assert.ok(body.details.length >= 2);
  });

  it('POST /send-email returns 400 on malformed JSON body', async () => {
    const response = await fetch(`${baseUrl}/send-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"to": "user@example.com",',
    });
    const body = (await response.json()) as { success: boolean; error: string };

    assert.equal(response.status, 400);
    assert.deepEqual(body, {
      success: false,
      error: 'Invalid JSON request body',
    });
  });

  it('POST /send-email returns 502 when the email provider fails', async () => {
    sendEmailHandler = async () => {
      throw new EmailProviderError('You can only send testing emails to your own email address', 403);
    };

    const response = await fetch(`${baseUrl}/send-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: 'someone@example.com',
        subject: 'Provider Error Test',
        text: 'Hello',
      }),
    });
    const body = (await response.json()) as {
      success: boolean;
      error: string;
      providerStatusCode?: number;
    };

    assert.equal(response.status, 502);
    assert.deepEqual(body, {
      success: false,
      error: 'You can only send testing emails to your own email address',
      providerStatusCode: 403,
    });
  });

  it('POST /send-email returns 500 on unexpected internal errors', async () => {
    const originalConsoleError = console.error;
    console.error = () => {};
    sendEmailHandler = async () => {
      throw new Error('Unexpected bug');
    };

    try {
      const response = await fetch(`${baseUrl}/send-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: 'someone@example.com',
          subject: 'Internal Error Test',
          text: 'Hello',
        }),
      });
      const body = (await response.json()) as { success: boolean; error: string };

      assert.equal(response.status, 500);
      assert.deepEqual(body, {
        success: false,
        error: 'Internal server error',
      });
    } finally {
      console.error = originalConsoleError;
    }
  });

  it('returns 404 JSON for unknown routes', async () => {
    const response = await fetch(`${baseUrl}/does-not-exist`);
    const body = (await response.json()) as { success: boolean; error: string };

    assert.equal(response.status, 404);
    assert.deepEqual(body, {
      success: false,
      error: 'Route not found',
    });
  });
});
