import { mountStudentWorkspace, type StudentExercise } from 'crypto-lab-hidden-bit/experiments';
import { createCardTrickChallenge, type CardTrickMode } from './challenge/card-trick.js';
import { withReading } from './reading.js';

export const PYTHON_STARTER = `def adversary(oracle) -> int:
    view = oracle.reveal(None)
    # TODO: use only the public row and cut weights to guess Alice's bit.
    _ = view
    return 0
`;

export const PYTHON_SOLUTION = `def adversary(oracle) -> int:
    view = oracle.reveal(None)
    row = view["row"]
    weights = view["cut_weights"]

    def probability(start):
        for shift in range(5):
            if start[shift:] + start[:shift] == row:
                return weights[shift]
        return 0

    return 1 if probability("SHHSH") > probability("HSHSH") else 0
`;

const pythonApiHint =
  'def adversary(oracle) -> int returns exactly 0 or 1. oracle.reveal(None) may be called once and returns row, cut_weights and bob_bit. row is exactly five S/H symbols; cut_weights are public non-negative integers indexed by left-cut depth 0 through 4; bob_bit is always 0.';

function exercise(
  id: string,
  mode: CardTrickMode,
  label: string,
  description: string,
  prediction: string,
  explanation: string,
): StudentExercise<0 | 1> {
  return {
    id,
    label,
    description,
    inputHint:
      'Each trial samples a fresh fair Alice bit and a fresh secret left cut from the selected public dealer weights. Bob’s bit is fixed at 0, so the AND output itself does not reveal Alice’s bit.',
    apiHint:
      'async function attack(oracle) returns 0 or 1. await oracle.reveal(null) may be called once and returns only row, cut_weights and bob_bit.',
    metric: {
      kind: 'distinguishing',
      explanation:
        'Success is the fraction of correct Alice-bit guesses. Signed advantage is twice that rate minus one, and the Wilson success interval is transformed to the same scale.',
    },
    card: withReading('challenge', {
      construction: label,
      game: 'See one public five-card row produced by a secret cut, then guess Alice’s fair hidden bit while Bob holds 0.',
      budget: 'One immutable reveal is allowed. A malformed or repeated call, wrong return type, exception or timeout ends the batch as an error.',
      predict: prediction,
    }),
    starter: 'async function attack(oracle) {\n  const view = await oracle.reveal(null);\n  void view;\n  return 0;\n}',
    python: { starter: PYTHON_STARTER, apiHint: pythonApiHint },
    worked: {
      source: 'async function attack(oracle) {\n  const view = await oracle.reveal(null);\n  void view;\n  return 0;\n}',
      pythonSource: PYTHON_SOLUTION,
      title: 'Compare the row’s weight under Alice’s two possible layouts',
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
    'Uniform secret cut',
    'All five cut depths are equally likely and the revealed-row distributions for Alice’s two bits are identical.',
    'Optimal success exactly 1/2, signed advantage 0.',
    'Every possible row has the same weight under both starting layouts, so the posterior remains tied and no program can beat a fair guess in this game.',
  ),
  exercise(
    'card-almost',
    'almost',
    'Four-depth dealer',
    'The dealer chooses uniformly from cut depths 0 through 3 and never chooses depth 4.',
    'Optimal success exactly 5/8, signed advantage 1/4.',
    'The missing depth creates two rows whose likelihoods differ. Comparing the two exact posterior weights is Bayes-optimal for the fair hidden bit.',
  ),
  exercise(
    'card-lazy',
    'lazy',
    'Lazy two-depth dealer',
    'The dealer chooses only cut depth 0 or 1, with equal probability.',
    'Optimal success exactly 1, signed advantage 1.',
    'Alice’s two possible layouts reach disjoint pairs of rows under these two cuts, so one public row identifies the hidden bit exactly.',
  ),
];

export function mountCardTrickChallenge(panel: HTMLElement): void {
  mountStudentWorkspace(panel, {
    exercises: cardTrickExercises,
    kind: 'Distinguish',
    level: 'Advanced',
    goal: 'Write a Python distinguisher that measures exactly what a non-uniform secret cut leaks about Alice’s bit.',
    heading: 'Challenge',
    kicker: 'STUDENT-WRITTEN PYTHON',
    intro:
      'Take Bob’s seat while his own bit is fixed so the AND result gives him nothing about Alice. Your program sees the revealed five-card row and the dealer’s public cut weights, then guesses Alice’s hidden bit. Comparing the honest and biased dealers turns indistinguishability into a measured experiment.',
    rules:
      'Every independent trial samples a fair Alice bit and a fresh secret cut from the selected distribution. Call reveal once with None, then return the integer 0 or 1. The pre-cut row, selected cut, hidden bit and random state never cross the oracle bridge.',
    worlds: [
      { label: 'b = 0', title: 'Alice committed to 0', description: 'The first possible five-card layout is selected.' },
      { label: 'b = 1', title: 'Alice committed to 1', description: 'The second possible five-card layout is selected.' },
    ],
    runtimeHint:
      'Python runs in a dedicated worker with an external deadline. A timeout terminates that worker; a later Run starts a clean worker and fresh games.',
    traceHint:
      'The transcript records only that one public row was revealed. It never exports the pre-cut layout, cut depth, hidden bit or random state before scoring.',
    languages: ['python'],
    defaultTrials: 100,
    maxTrials: 500,
    pythonKit: { href: 'card-trick-python-kit.zip', label: 'Download the Python kit' },
    exportFilename: 'card-trick-distinguisher-experiment.json',
  });
}
