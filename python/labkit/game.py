"""Native mirror of the Card Trick distinguishing games."""

import copy
import secrets

MODES = ("uniform", "almost", "lazy")
WEIGHTS = {
    "uniform": (1, 1, 1, 1, 1),
    "almost": (1, 1, 1, 1, 0),
    "lazy": (1, 1, 0, 0, 0),
}
START_ROWS = ("HSHSH", "SHHSH")


class GameError(Exception):
    """A fail-closed game contract violation."""


def rotate(row, shift):
    if type(row) is not str or len(row) != 5 or set(row) - {"S", "H"}:
        raise GameError("A card row must contain exactly five S/H symbols.")
    if type(shift) is not int or not 0 <= shift < 5:
        raise GameError("The cut must be from 0 through 4.")
    return row[shift:] + row[:shift]


def build_view(mode, bit, shift):
    if mode not in MODES:
        raise GameError("Unknown dealer.")
    if type(bit) is not int or bit not in (0, 1):
        raise GameError("Alice's hidden bit must be 0 or 1.")
    return {
        "row": rotate(START_ROWS[bit], shift),
        "cut_weights": list(WEIGHTS[mode]),
        "bob_bit": 0,
    }


def weighted_shift(weights, randbelow):
    total = sum(weights)
    ticket = randbelow(total)
    if type(ticket) is not int or not 0 <= ticket < total:
        raise GameError("The random source returned an invalid cut ticket.")
    cumulative = 0
    for shift, weight in enumerate(weights):
        cumulative += weight
        if ticket < cumulative:
            return shift
    raise GameError("The dealer weights carry no probability.")


class CardGame:
    """One fair-bit game with one immutable public reveal."""

    def __init__(self, mode="uniform", randbelow=None):
        if mode not in MODES:
            raise GameError("Unknown dealer.")
        self.mode = mode
        self._randbelow = randbelow or secrets.randbelow
        self.bit = self._randbelow(2)
        self.shift = weighted_shift(WEIGHTS[mode], self._randbelow)
        self._view = build_view(mode, self.bit, self.shift)
        self._revealed = False
        self._closed = False
        self._failure = None

    def _fail(self, error):
        if self._failure is None:
            self._failure = error if isinstance(error, GameError) else GameError(str(error))
        raise self._failure

    def _check_open(self):
        if self._failure is not None:
            raise self._failure
        if self._closed:
            raise GameError("This game is already closed.")

    def reveal(self, argument):
        self._check_open()
        if argument is not None:
            self._fail(GameError("Call reveal(None)."))
        if self._revealed:
            self._fail(GameError("This game allows one reveal(None) call."))
        self._revealed = True
        return copy.deepcopy(self._view)

    def finish(self, answer):
        self._check_open()
        if type(answer) is not int or answer not in (0, 1):
            self._fail(GameError("adversary(oracle) must return the integer 0 or 1."))
        self._closed = True
        return answer == self.bit


def fixture_view(case):
    """Build one shared deterministic browser/Python fixture."""
    return build_view(case["mode"], case["bit"], case["shift"])
