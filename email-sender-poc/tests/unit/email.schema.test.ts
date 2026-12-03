import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { emailPayloadSchema } from '../../src/schemas/email.schema.js';

describe('emailPayloadSchema', () => {
  it('accepts a valid text-only payload and trims fields', () => {
    const result = emailPayloadSchema.safeParse({
      to: '  user@example.com  ',
      subject: '  Hello World  ',
      text: '  Message body  ',
    });

    assert.equal(result.success, true);
    if (result.success) {
      assert.deepEqual(result.data, {
        to: 'user@example.com',
        subject: 'Hello World',
        text: 'Message body',
      });
    }
  });

  it('accepts a valid html-only payload', () => {
    const result = emailPayloadSchema.safeParse({
      to: 'user@example.com',
      subject: 'HTML Email',
      html: '<p>Hello</p>',
    });

    assert.equal(result.success, true);
  });

  it('rejects invalid recipient email addresses', () => {
    const result = emailPayloadSchema.safeParse({
      to: 'invalid-email',
      subject: 'Hello',
      text: 'Body',
    });

    assert.equal(result.success, false);
  });

  it('rejects empty or whitespace-only subjects', () => {
    const result = emailPayloadSchema.safeParse({
      to: 'user@example.com',
      subject: '   ',
      text: 'Body',
    });

    assert.equal(result.success, false);
  });

  it('rejects payloads missing both text and html', () => {
    const result = emailPayloadSchema.safeParse({
      to: 'user@example.com',
      subject: 'Missing content',
    });

    assert.equal(result.success, false);
  });

  it('rejects whitespace-only text when html is not provided', () => {
    const result = emailPayloadSchema.safeParse({
      to: 'user@example.com',
      subject: 'Blank text',
      text: '   ',
    });

    assert.equal(result.success, false);
  });
});
