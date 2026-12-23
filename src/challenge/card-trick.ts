import type { StudentGame, StudentQuery, WireValue } from 'crypto-lab-hidden-bit/experiments';
import { cut, layout, toKey } from '../cards/protocol.js';
import { drawShift, type CutWeights } from '../cards/shuffle.js';
import type { Bit, Shift } from '../cards/types.js';

export type CardTrickMode = 'uniform' | 'almost' | 'lazy';

export const CARD_TRICK_MODES: readonly CardTrickMode[] = ['uniform', 'almost', 'lazy'];

export const CARD_TRICK_WEIGHTS: Readonly<Record<CardTrickMode, readonly [number, number, number, number, number]>> = {
  uniform: [1, 1, 1, 1, 1],
  almost: [1, 1, 1, 1, 0],
  lazy: [1, 1, 0, 0, 0],
};

const NORMALIZED_WEIGHTS: Readonly<Record<CardTrickMode, CutWeights>> = {
  uniform: [0.2, 0.2, 0.2, 0.2, 0.2],
  almost: [0.25, 0.25, 0.25, 0.25, 0],
  lazy: [0.5, 0.5, 0, 0, 0],
};

export interface CardTrickView {
  readonly row: string;
  readonly cut_weights: readonly [number, number, number, number, number];
  readonly bob_bit: 0;
}

export function buildChallengeView(mode: CardTrickMode, bit: Bit, shift: Shift): CardTrickView {
  if (!CARD_TRICK_MODES.includes(mode)) throw new TypeError('Unknown dealer.');
  if (bit !== 0 && bit !== 1) throw new TypeError('Alice’s hidden bit must be 0 or 1.');
  if (!Number.isInteger(shift) || shift < 0 || shift > 4) throw new TypeError('The cut must be from 0 through 4.');
  return {
    row: toKey(cut(layout({ a: bit, b: 0 }), shift)),
    cut_weights: [...CARD_TRICK_WEIGHTS[mode]],
    bob_bit: 0,
  };
}

export interface CardTrickPlatform {
  randomByte(): number;
  draw(weights: CutWeights): Shift;
}

const webPlatform: CardTrickPlatform = {
  randomByte: () => crypto.getRandomValues(new Uint8Array(1))[0]!,
  draw: (weights) => drawShift(weights),
};

function readGuess(raw: unknown): 0 | 1 {
  if (raw === 0 || raw === 1) return raw;
  throw new TypeError('adversary(oracle) must return the integer 0 or 1.');
}

export function createCardTrickChallenge(
  mode: CardTrickMode,
  platform: CardTrickPlatform = webPlatform,
): StudentGame<0 | 1> {
  if (!CARD_TRICK_MODES.includes(mode)) throw new TypeError('Unknown dealer.');
  const bit = (platform.randomByte() & 1) as Bit;
  const shift = platform.draw(NORMALIZED_WEIGHTS[mode]);
  const view = buildChallengeView(mode, bit, shift);
  const transcript: StudentQuery[] = [];
  let revealed = false;
  let closed = false;
  let failure: Error | undefined;

  const fail = (cause: unknown): never => {
    failure ??= cause instanceof Error ? cause : new Error('The oracle failed.');
    throw failure;
  };
  const checkOpen = (): void => {
    if (failure) throw failure;
    if (closed) throw new Error('This game is already closed.');
  };

  return {
    oracles: Object.freeze({
      reveal: async (argument: unknown) => {
        checkOpen();
        if (argument !== null) return fail(new TypeError('Call reveal(None).'));
        if (revealed) return fail(new Error('This game allows one reveal(None) call.'));
        revealed = true;
        transcript.push({
          method: 'reveal',
          input: 'None',
          output: `row ${view.row} ; cut_weights ${view.cut_weights.join(', ')} ; bob_bit ${view.bob_bit}`,
        });
        return structuredClone(view) as unknown as WireValue;
      },
    }),
    parseResult: readGuess,
    finish: (answer: 0 | 1) => {
      checkOpen();
      const guess = readGuess(answer);
      closed = true;
      return {
        won: guess === bit,
        title: guess === bit ? 'Correct hidden bit' : 'Incorrect hidden bit',
        detail: `Your guess was ${guess}; Alice’s hidden bit was ${bit}.`,
        queries: transcript.map((entry) => ({ ...entry })),
        distinguishing: { bit, guess },
        record: { dealer: mode, row: view.row },
      };
    },
    dispose: () => {
      closed = true;
    },
  };
}
