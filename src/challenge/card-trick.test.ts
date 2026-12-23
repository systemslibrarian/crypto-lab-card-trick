import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import fixtures from '../../python/fixtures/vectors.json';
import messages from '../../python/fixtures/messages.json';
import {
  CARD_TRICK_MODES,
  CARD_TRICK_WEIGHTS,
  buildChallengeView,
  createCardTrickChallenge,
  type CardTrickMode,
  type CardTrickPlatform,
  type CardTrickView,
} from './card-trick.js';
import type { Shift } from '../cards/types.js';

function platform(bit: 0 | 1, shift: Shift, observed?: number[][]): CardTrickPlatform {
  return {
    randomByte: () => bit,
    draw: (weights) => {
      observed?.push([...weights]);
      return shift;
    },
  };
}

function knownAttack(view: CardTrickView): 0 | 1 {
  const probability = (start: string): number => {
    for (let shift = 0; shift < 5; shift += 1) {
      if (start.slice(shift) + start.slice(0, shift) === view.row) return view.cut_weights[shift]!;
    }
    return 0;
  };
  return probability('SHHSH') > probability('HSHSH') ? 1 : 0;
}

describe('Card Trick Challenge', () => {
  it('reproduces every shared browser/Python fixture', () => {
    for (const fixture of fixtures) {
      expect(
        buildChallengeView(fixture.mode as CardTrickMode, fixture.bit as 0 | 1, fixture.shift as Shift),
        fixture.name,
      ).toEqual(fixture.view);
    }
  });

  it('matches the independently enumerated optimal success for every dealer', async () => {
    const expected = { uniform: 0.5, almost: 0.625, lazy: 1 } as const;
    for (const mode of CARD_TRICK_MODES) {
      let wins = 0;
      let constantWins = 0;
      let trials = 0;
      for (const bit of [0, 1] as const) {
        for (const shift of [0, 1, 2, 3, 4] as const) {
          const weight = CARD_TRICK_WEIGHTS[mode][shift];
          if (weight === 0) continue;
          const game = createCardTrickChallenge(mode, platform(bit, shift));
          const view = (await game.oracles.reveal(null)) as unknown as CardTrickView;
          wins += Number((await game.finish(knownAttack(view))).won) * weight;
          constantWins += Number(bit === 0) * weight;
          trials += weight;
        }
      }
      expect(wins / trials, mode).toBe(expected[mode]);
      expect(constantWins / trials, `${mode} constant-bit control`).toBe(0.5);
    }
  });

  it('keeps the uniform revealed-row distributions identical under both hidden bits', () => {
    const rows = (bit: 0 | 1) =>
      [0, 1, 2, 3, 4].map((shift) => buildChallengeView('uniform', bit, shift as Shift).row).sort();
    expect(rows(0)).toEqual(rows(1));
  });

  it('uses the existing normalized dealer distributions while exposing only public integer weights', async () => {
    const observed: number[][] = [];
    for (const mode of CARD_TRICK_MODES) {
      const game = createCardTrickChallenge(mode, platform(0, 0, observed));
      const view = (await game.oracles.reveal(null)) as unknown as CardTrickView;
      expect(Object.keys(view).sort()).toEqual(['bob_bit', 'cut_weights', 'row']);
      expect(view.cut_weights).toEqual(CARD_TRICK_WEIGHTS[mode]);
      expect(view.bob_bit).toBe(0);
    }
    expect(observed).toEqual([
      [0.2, 0.2, 0.2, 0.2, 0.2],
      [0.25, 0.25, 0.25, 0.25, 0],
      [0.5, 0.5, 0, 0, 0],
    ]);
  });

  it('samples Alice and the cut independently for every fresh game', async () => {
    const first = createCardTrickChallenge('almost', platform(0, 1));
    const second = createCardTrickChallenge('almost', platform(1, 3));
    const firstView = (await first.oracles.reveal(null)) as unknown as CardTrickView;
    const secondView = (await second.oracles.reveal(null)) as unknown as CardTrickView;
    expect(firstView.row).toBe('SHSHH');
    expect(secondView.row).toBe('SHSHH');
    expect((await first.finish(0)).won).toBe(true);
    expect((await second.finish(1)).won).toBe(true);
  });

  it('fails closed on malformed, repeated and post-game calls and wrong results', async () => {
    const malformed = createCardTrickChallenge('uniform', platform(0, 0));
    await expect(malformed.oracles.reveal(1)).rejects.toThrow(/reveal\(None\)/);
    await expect(malformed.oracles.reveal(null)).rejects.toThrow(/reveal\(None\)/);
    expect(() => malformed.parseResult('0')).toThrow(/integer 0 or 1/);
    expect(() => malformed.parseResult(true)).toThrow(/integer 0 or 1/);
    expect(() => malformed.parseResult(2)).toThrow(/integer 0 or 1/);

    const repeated = createCardTrickChallenge('almost', platform(0, 0));
    await repeated.oracles.reveal(null);
    await expect(repeated.oracles.reveal(null)).rejects.toThrow(/one reveal/);
    await expect(repeated.oracles.reveal(null)).rejects.toThrow(/one reveal/);

    const closed = createCardTrickChallenge('lazy', platform(1, 0));
    const view = (await closed.oracles.reveal(null)) as unknown as CardTrickView;
    await closed.finish(knownAttack(view));
    await expect(closed.oracles.reveal(null)).rejects.toThrow(/already closed/);
  });

  it('reports each game with its public row, its outcome and the world it counts in', async () => {
    for (const bit of [0, 1] as const) {
      for (const guess of [0, 1] as const) {
        const game = createCardTrickChallenge('almost', platform(bit, 2));
        const view = (await game.oracles.reveal(null)) as unknown as CardTrickView;
        const outcome = await game.finish(guess);
        expect(outcome.won).toBe(guess === bit);
        expect(outcome.title).toBe(guess === bit ? 'Correct hidden bit' : 'Incorrect hidden bit');
        expect(outcome.detail).toBe(`Your guess was ${guess}; Alice’s hidden bit was ${bit}.`);
        expect(outcome.distinguishing).toEqual({ bit, guess });
        expect(outcome.record).toEqual({ dealer: 'almost', row: view.row });
        expect(outcome.queries).toEqual([
          { method: 'reveal', input: 'None', output: `row ${view.row} ; cut_weights 1, 1, 1, 1, 0 ; bob_bit 0` },
        ]);
      }
    }
    const silent = createCardTrickChallenge('lazy', platform(1, 0));
    const outcome = await silent.finish(1);
    expect(outcome.queries).toEqual([]);
    expect(outcome.record).toEqual({ dealer: 'lazy', row: 'SHHSH' });
  });

  it('draws Alice’s bit and the cut from crypto.getRandomValues by default', async () => {
    const random = vi.spyOn(Math, 'random');
    const source = vi.spyOn(globalThis.crypto, 'getRandomValues');
    try {
      const seen = { uniform: new Set<string>(), lazy: new Set<string>() };
      const bits = new Set<number>();
      for (const mode of ['uniform', 'lazy'] as const) {
        for (let index = 0; index < 200; index += 1) {
          const game = createCardTrickChallenge(mode);
          seen[mode].add(((await game.oracles.reveal(null)) as unknown as CardTrickView).row);
          bits.add((await game.finish(0)).distinguishing!.bit);
        }
      }
      // A uniform cut shows all five rows; the lazy dealer only the four rows of depths 0 and 1.
      expect(seen.uniform.size).toBe(5);
      expect([...seen.lazy].sort()).toEqual(['HHSHS', 'HSHSH', 'SHHSH', 'SHSHH']);
      expect([...bits].sort()).toEqual([0, 1]);
      expect(source).toHaveBeenCalled();
      expect(random).not.toHaveBeenCalled();
    } finally {
      random.mockRestore();
      source.mockRestore();
    }
  });

  it('refuses with the same texts as the Python kit', async () => {
    const argument = createCardTrickChallenge('uniform', platform(0, 0));
    await expect(argument.oracles.reveal([])).rejects.toThrow(new TypeError(messages.revealArgument));
    const twice = createCardTrickChallenge('uniform', platform(0, 0));
    await twice.oracles.reveal(null);
    await expect(twice.oracles.reveal(null)).rejects.toThrow(new Error(messages.revealOnce));
    const closed = createCardTrickChallenge('uniform', platform(0, 0));
    await closed.finish(0);
    await expect(closed.oracles.reveal(null)).rejects.toThrow(new Error(messages.closed));
    expect(() => closed.finish(0)).toThrow(new Error(messages.closed));
    for (const answer of [2, -1, '1', true, false, null, undefined, 1.5, [1]]) {
      expect(() => argument.parseResult(answer)).toThrow(new TypeError(messages.answer));
    }
  });

  it('keeps the kit’s independent start rows aligned with the browser fixtures', () => {
    const kit = readFileSync('python/labkit/game.py', 'utf8');
    expect(kit).toContain('START_ROWS = ("HSHSH", "SHHSH")');
    expect(kit).toContain('"almost": (1, 1, 1, 1, 0)');
    expect(kit).toContain('"lazy": (1, 1, 0, 0, 0)');
  });
});
