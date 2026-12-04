import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Participant } from '../../src/schemas/participants.schema.js';
import { drawSecretSanta } from '../../src/services/draw.service.js';

describe('drawSecretSanta', () => {
  it('throws when fewer than 2 participants are provided', () => {
    assert.throws(() => drawSecretSanta([]), /At least 2 participants/);
    assert.throws(
      () => drawSecretSanta([{ name: 'Alice', email: 'alice@example.com' }]),
      /At least 2 participants/,
    );
  });

  it('swaps two participants cleanly', () => {
    const participants: Participant[] = [
      { name: 'Alice', email: 'alice@example.com' },
      { name: 'Bob', email: 'bob@example.com' },
    ];

    const assignments = drawSecretSanta(participants);
    assert.equal(assignments.length, 2);
    assert.equal(assignments[0]?.giver.name, 'Alice');
    assert.equal(assignments[0]?.receiver.name, 'Bob');
    assert.equal(assignments[1]?.giver.name, 'Bob');
    assert.equal(assignments[1]?.receiver.name, 'Alice');
  });

  it('retries when a shuffle creates a fixed point', () => {
    const participants: Participant[] = [
      { name: 'Alice', email: 'alice@example.com' },
      { name: 'Bob', email: 'bob@example.com' },
      { name: 'Charlie', email: 'charlie@example.com' },
    ];

    // First pass: i=2 -> j=2, i=1 -> j=1 (identity shuffle [Alice, Bob, Charlie])
    // Second pass: i=2 -> j=0, i=1 -> j=0 (valid derangement [Bob, Charlie, Alice])
    const sequence = [2, 1, 0, 0];
    let index = 0;

    const assignments = drawSecretSanta(participants, () => {
      const value = sequence[index] ?? 0;
      index += 1;
      return value;
    });

    assert.equal(index, 4);
    assert.deepEqual(
      assignments.map((a) => [a.giver.name, a.receiver.name]),
      [
        ['Alice', 'Bob'],
        ['Bob', 'Charlie'],
        ['Charlie', 'Alice'],
      ],
    );
  });
});
