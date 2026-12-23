import { mountStudentWorkspace, type StudentExercise } from 'crypto-lab-hidden-bit/experiments';
import { createCardTrickChallenge, type CardTrickMode } from './challenge/card-trick.js';
import { withReading } from './reading.js';

/** The same text as python/starters/adversary.py (checked by src/python-kit.test.ts). */
export const PYTHON_STARTER = `def adversary(oracle) -> int:
    view = oracle.reveal(None)
    row = view["row"]
    weights = view["cut_weights"]
    # row: the cards after the cut,
    #   S = spade, H = heart.
    # weights[d]: how often the
    #   dealer cuts by depth d.
    # TODO: guess Alice's bit from
    # row and weights. Return 0 or 1.
    return 0
`;

/** The same text as python/solutions/posterior.py (checked by src/python-kit.test.ts). */
export const PYTHON_SOLUTION = `def adversary(oracle) -> int:
    view = oracle.reveal(None)
    row = view["row"]
    weights = view["cut_weights"]
    # Alice's row before the cut, for
    # her bit 0 and 1 (Bob holds 0).
    start = ["HSHSH", "SHHSH"]

    def weight(bit):
        # How often the dealer's cut
        # turns start[bit] into row.
        s = start[bit]
        for d in range(5):
            if s[d:] + s[:d] == row:
                return weights[d]
        return 0

    # Guess the bit that makes this
    # row more likely. On a tie, both
    # guesses are equally good.
    if weight(1) > weight(0):
        return 1
    return 0
`;

export const PYTHON_API_HINT =
  'def adversary(oracle) -> int must return 0 or 1. Call view = oracle.reveal(None) once. view is a dict: view["row"] is the row after the cut as text, S for a spade and H for a heart, for example "SHSHH"; view["cut_weights"] is a list of five whole numbers, how often the dealer cuts by depth 0, 1, 2, 3 and 4; view["bob_bit"] is always 0. A cut by depth d moves the first d cards to the end: start[d:] + start[:d].';

/** The page never offers JavaScript for this Challenge; these stand in for the shared type only. */
const JAVASCRIPT_PLACEHOLDER = 'async function attack(oracle) {\n  const view = await oracle.reveal(null);\n  void view;\n  return 0;\n}';

function exercise(
  id: string,
  mode: CardTrickMode,
  label: string,
  weights: string,
  description: string,
  question: string,
  prediction: string,
  explanation: string,
): StudentExercise<0 | 1> {
  return {
    id,
    label,
    description,
    inputHint:
      'Each game draws a new fair bit for Alice and a new secret cut from this dealer’s weights. Bob’s bit is always 0, so the AND answer is always 0 and does not show Alice’s bit.',
    apiHint:
      'async function attack(oracle) returns 0 or 1. await oracle.reveal(null) may be called once and returns only row, cut_weights and bob_bit.',
    metric: {
      kind: 'distinguishing',
      explanation:
        'Success rate is the share of games in which your guess equals Alice’s bit. Signed advantage is 2 × success rate − 1: 0 means no better than a coin flip, and 1 means always right. The 95% interval shows how far the estimate can move by chance.',
    },
    card: withReading('challenge', {
      construction: `${label}: cut weights ${weights} for depth 0, 1, 2, 3 and 4.`,
      game: 'You see one row of five cards after a secret cut. You guess Alice’s bit. Bob’s bit is 0.',
      budget:
        'One call to reveal(None) in each game, and at most 4 seconds. A wrong argument, a second call, an answer other than 0 or 1, an error in your program or a timeout stops the whole batch. That game counts as an error, never as a loss.',
      predict: question,
    }),
    starter: JAVASCRIPT_PLACEHOLDER,
    python: { starter: PYTHON_STARTER, apiHint: PYTHON_API_HINT },
    worked: {
      source: JAVASCRIPT_PLACEHOLDER,
      pythonSource: PYTHON_SOLUTION,
      title: 'Compare how likely the row is under each of Alice’s bits',
      prediction,
      explanation,
    },
    createGame: () => createCardTrickChallenge(mode),
  };
}

export const cardTrickExercises: readonly StudentExercise<0 | 1>[] = [
  exercise(
    'card-uniform',
    'uniform',
    'Uniform cut (correct)',
    '1, 1, 1, 1, 1',
    'The dealer cuts by depth 0, 1, 2, 3 or 4, each with probability 1/5. This is the protocol as it should be played.',
    'Can any program guess Alice’s bit more often than half the time with this dealer? Why, or why not?',
    'Expected success rate 1/2 (50%), signed advantage 0. No program can do better with this dealer.',
    'Alice’s row for 1 is her row for 0 cut by depth 3. With a uniform cut, each of the five rows appears with probability 1/5 for both of her bits, so the row tells you nothing. The program always sees two equal weights and answers 0, which is right half the time. This uniform cut is the fixed version of the protocol: it is what keeps Alice’s bit secret.',
  ),
  exercise(
    'card-almost',
    'almost',
    'Almost uniform — four depths',
    '1, 1, 1, 1, 0',
    'The dealer cuts by depth 0, 1, 2 or 3, each with probability 1/4, and never by depth 4.',
    'Which rows can appear for only one of Alice’s bits? How often does the best program guess right?',
    'Expected success rate 5/8 (62.5%), signed advantage 1/4. No program can do better with this dealer.',
    'Depth 4 never happens, so two rows give the bit away: HHSHS comes only from Alice’s 1, and HSHHS only from her 0. The other three rows are equally likely for both bits, and there the program answers 0. So it is right in every game where Alice holds 0, and in the quarter of the other games that show HHSHS: 1/2 + 1/2 × 1/4 = 5/8. A uniform cut (the first dealer) closes this gap.',
  ),
  exercise(
    'card-lazy',
    'lazy',
    'Lazy dealer — cuts 0 or 1',
    '1, 1, 0, 0, 0',
    'The dealer cuts only by depth 0 or 1, each with probability 1/2.',
    'Which two rows can Alice’s 0 produce, and which two can her 1 produce? How often can a program guess right?',
    'Expected success rate 1 (100%), signed advantage 1.',
    'With only depths 0 and 1, Alice’s 0 gives the row HSHSH or SHSHH, and her 1 gives SHHSH or HHSHS. No row is possible for both bits, so every row shows her bit. A uniform cut (the first dealer) spreads both bits evenly over all five rows.',
  ),
];

export function mountCardTrickChallenge(panel: HTMLElement): void {
  mountStudentWorkspace(panel, {
    exercises: cardTrickExercises,
    kind: 'Distinguish',
    level: 'Advanced',
    goal: 'Write a Python program that guesses Alice’s secret bit from one revealed row of cards, and measure how often it is right with each dealer.',
    heading: 'Challenge',
    kicker: 'STUDENT-WRITTEN PYTHON',
    intro:
      'You play Bob. Bob’s own bit is 0, so the AND answer is always 0 and tells him nothing about Alice’s bit. Your program sees the five cards after the cut and the dealer’s public cut weights, and it guesses Alice’s bit. With a uniform cut, no program can do better than a coin flip; with a biased cut, a good program can.',
    rules:
      'Each game draws a new fair bit for Alice (0 or 1, each half the time) and a new secret cut from the chosen dealer’s weights. Your program may call oracle.reveal(None) once, and it must return the integer 0 or 1. It never sees Alice’s bit, her row before the cut, or the cut depth. Each game may take at most 4 seconds.',
    worlds: [
      { label: 'a = 0', title: 'Alice’s bit is 0', description: 'Before the cut the row is H S H S H: Alice’s ♥♠, the dealer’s ♥, then Bob’s ♠♥.' },
      { label: 'a = 1', title: 'Alice’s bit is 1', description: 'Before the cut the row is S H H S H: Alice’s ♠♥, the dealer’s ♥, then Bob’s ♠♥.' },
    ],
    worldsLabel: 'Alice’s two possible bits',
    runtimeHint:
      'Your program runs in Python inside your browser, in a separate worker that cannot see Alice’s bit or the cut. Each game may take at most 4 seconds. After a timeout the worker is stopped, and the next Run starts a new one.',
    traceHint:
      'Shown after your program has answered: the call it made and the public row and weights it received. Alice’s bit appears only in the result line.',
    languages: ['python'],
    defaultTrials: 100,
    maxTrials: 500,
    pythonKit: { href: 'card-trick-python-kit.zip', label: 'Download the Python kit' },
    exportFilename: 'card-trick-distinguisher-experiment.json',
  });
}
