import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import fixtures from '../../python/fixtures/vectors.json';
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

  it('keeps the kit’s independent start rows aligned with the browser fixtures', () => {
    const kit = readFileSync('python/labkit/game.py', 'utf8');
    expect(kit).toContain('START_ROWS = ("HSHSH", "SHHSH")');
    expect(kit).toContain('"almost": (1, 1, 1, 1, 0)');
    expect(kit).toContain('"lazy": (1, 1, 0, 0, 0)');
  });
});
