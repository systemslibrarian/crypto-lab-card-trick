import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PYTHON_SOLUTION, PYTHON_STARTER } from './student-challenge.js';
import { CARD_TRICK_WEIGHTS } from './challenge/card-trick.js';

const kit = (path: string): string => readFileSync(resolve('python', path), 'utf8');

describe('take-home Python kit', () => {
  it('ships the same starter, worked solution and helpers as the page', () => {
    expect(kit('starters/adversary.py')).toBe(PYTHON_STARTER);
    expect(kit('solutions/posterior.py')).toBe(PYTHON_SOLUTION);
    expect(kit('labkit/helpers.py')).toBe(
      readFileSync(resolve('node_modules/crypto-lab-hidden-bit/python/labkit/helpers.py'), 'utf8'),
    );
  });

  it('uses the page’s dealer weights and time limit', () => {
    const game = kit('labkit/game.py');
    for (const [mode, weights] of Object.entries(CARD_TRICK_WEIGHTS)) {
      expect(game).toContain(`"${mode}": (${weights.join(', ')}),`);
    }
    expect(kit('run_game.py')).toContain('TIME_LIMIT = 4.0 ');
  });
});
