import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseParticipantsMap } from '../../src/schemas/participants.schema.js';

describe('participants schema', () => {
  it('parses and trims a valid name-to-email map', () => {
    const participants = parseParticipantsMap({
      ' Alice ': ' alice@example.com ',
      Bob: 'bob@example.com',
    });

    assert.deepEqual(participants, [
      { name: 'Alice', email: 'alice@example.com' },
      { name: 'Bob', email: 'bob@example.com' },
    ]);
  });

  it('rejects non-object inputs, arrays, and null', () => {
    assert.throws(() => parseParticipantsMap(null), /JSON object/);
    assert.throws(() => parseParticipantsMap(['Alice']), /JSON object/);
    assert.throws(() => parseParticipantsMap('Alice'), /JSON object/);
  });

  it('rejects fewer than 2 participants', () => {
    assert.throws(() => parseParticipantsMap({}), /at least 2 participants/);
    assert.throws(
      () => parseParticipantsMap({ Alice: 'alice@example.com' }),
      /at least 2 participants/,
    );
  });

  it('rejects empty names and invalid emails', () => {
    assert.throws(
      () => parseParticipantsMap({ '   ': 'a@example.com', Bob: 'bob@example.com' }),
      /name cannot be empty/,
    );
    assert.throws(
      () => parseParticipantsMap({ Alice: 'not-an-email', Bob: 'bob@example.com' }),
      /valid email address/,
    );
  });

  it('rejects duplicate names or emails (case-insensitive)', () => {
    assert.throws(
      () =>
        parseParticipantsMap({
          Alice: 'alice1@example.com',
          ' alice ': 'alice2@example.com',
        }),
      /duplicate participant name/,
    );
    assert.throws(
      () =>
        parseParticipantsMap({
          Alice: 'shared@example.com',
          Bob: 'SHARED@example.com',
        }),
      /duplicate email/,
    );
  });
});
