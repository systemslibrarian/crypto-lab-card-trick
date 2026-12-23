"""The Card Trick game of this kit, built the same way as the page game.

The page builds it in src/challenge/card-trick.ts. run_game.py keeps every game
in its own process: your program only gets an oracle with one method, reveal.
"""

import copy
import secrets
from dataclasses import dataclass

MODES = ("uniform", "almost", "lazy")
# How often the dealer cuts by depth 0, 1, 2, 3 and 4. These numbers are public.
WEIGHTS = {
    "uniform": (1, 1, 1, 1, 1),
    "almost": (1, 1, 1, 1, 0),
    "lazy": (1, 1, 0, 0, 0),
}
# The row before the cut, for Alice's bit 0 and 1, when Bob's bit is 0:
# Alice's two cards (0 = H S, 1 = S H), the dealer's heart, then Bob's S H.
START_ROWS = ("HSHSH", "SHHSH")

# The same refusal texts as the page (python/fixtures/messages.json).
REVEAL_ARGUMENT = "Call reveal(None)."
REVEAL_ONCE = "This game allows one reveal(None) call."
CLOSED = "This game is already closed."
ANSWER = "adversary(oracle) must return the integer 0 or 1."


class GameError(Exception):
    """A broken rule. The game ends as an error, never as a win or a loss."""


@dataclass(frozen=True)
class Outcome:
    won: bool
    title: str
    detail: str
    bit: int
    guess: int


def rotate(row, depth):
    """Cut the row by `depth`: the first `depth` cards move to the end."""
    if type(row) is not str or len(row) != 5 or set(row) - {"S", "H"}:
        raise GameError("A card row must contain exactly five S/H symbols.")
    if type(depth) is not int or not 0 <= depth < 5:
        raise GameError("The cut must be from 0 through 4.")
    return row[depth:] + row[:depth]


def build_view(mode, bit, depth):
    """What reveal(None) returns: the row after the cut and the public facts."""
    if mode not in MODES:
        raise GameError("Unknown dealer.")
    if type(bit) is not int or bit not in (0, 1):
        raise GameError("Alice's hidden bit must be 0 or 1.")
    return {
        "row": rotate(START_ROWS[bit], depth),
        "cut_weights": list(WEIGHTS[mode]),
        "bob_bit": 0,
    }


def weighted_depth(weights, randbelow):
    """Draw a cut depth with probability weight / sum(weights)."""
    total = sum(weights)
    ticket = randbelow(total)
    if type(ticket) is not int or not 0 <= ticket < total:
        raise GameError("The random source returned an invalid cut ticket.")
    cumulative = 0
    for depth, weight in enumerate(weights):
        cumulative += weight
        if ticket < cumulative:
            return depth
    raise GameError("The dealer weights carry no probability.")


class CardGame:
    """One game: a fresh fair bit for Alice, a fresh secret cut, one reveal."""

    def __init__(self, mode="uniform", randbelow=None):
        if mode not in MODES:
            raise GameError("Unknown dealer.")
        draw = randbelow or secrets.randbelow
        bit = draw(2)
        if type(bit) is not int or bit not in (0, 1):
            raise GameError("The random source returned an invalid bit.")
        self._mode = mode
        self._bit = bit
        self._depth = weighted_depth(WEIGHTS[mode], draw)
        self._view = build_view(mode, self._bit, self._depth)
        self._revealed = False
        self._closed = False
        self._failure = None

    def _fail(self, error):
        if self._failure is None:
            self._failure = error
        raise self._failure

    def _check_open(self):
        if self._failure is not None:
            raise self._failure
        if self._closed:
            raise GameError(CLOSED)

    def reveal(self, argument):
        self._check_open()
        if argument is not None:
            self._fail(GameError(REVEAL_ARGUMENT))
        if self._revealed:
            self._fail(GameError(REVEAL_ONCE))
        self._revealed = True
        return copy.deepcopy(self._view)

    def finish(self, answer):
        self._check_open()
        if type(answer) is not int or answer not in (0, 1):
            self._fail(GameError(ANSWER))
        self._closed = True
        won = answer == self._bit
        return Outcome(
            won=won,
            title="Correct hidden bit" if won else "Incorrect hidden bit",
            detail=f"Your guess was {answer}; Alice\u2019s hidden bit was {self._bit}.",
            bit=self._bit,
            guess=answer,
        )


def fixture_view(case):
    """Build one shared browser/Python fixture."""
    return build_view(case["mode"], case["bit"], case["shift"])
