import { randomInt } from 'node:crypto';
import type { Participant } from '../schemas/participants.schema.js';

export interface DrawAssignment {
  giver: Participant;
  receiver: Participant;
}

export type RandomIntFn = (maxExclusive: number) => number;

function shuffleParticipants(
  items: readonly Participant[],
  nextRandomInt: RandomIntFn,
): Participant[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = nextRandomInt(i + 1);
    const current = copy[i]!;
    const target = copy[j]!;
    copy[i] = target;
    copy[j] = current;
  }
  return copy;
}

function isValidDerangement(
  givers: readonly Participant[],
  receivers: readonly Participant[],
): boolean {
  for (let i = 0; i < givers.length; i += 1) {
    if (givers[i]!.name === receivers[i]!.name) {
      return false;
    }
  }
  return true;
}

/**
 * Generates a uniformly random Secret Santa derangement where every
 * participant draws exactly one other participant and is drawn once.
 */
export function drawSecretSanta(
  participants: readonly Participant[],
  nextRandomInt: RandomIntFn = (maxExclusive) => randomInt(maxExclusive),
): DrawAssignment[] {
  if (participants.length < 2) {
    throw new Error('At least 2 participants are required for a Secret Santa draw');
  }

  let receivers = shuffleParticipants(participants, nextRandomInt);
  while (!isValidDerangement(participants, receivers)) {
    receivers = shuffleParticipants(participants, nextRandomInt);
  }

  return participants.map((giver, index) => ({
    giver,
    receiver: receivers[index]!,
  }));
}
