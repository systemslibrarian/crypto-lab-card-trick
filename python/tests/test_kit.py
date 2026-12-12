import json
import random
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from labkit.game import CardGame, GameError, WEIGHTS, fixture_view  # noqa: E402
from solutions.posterior import adversary as posterior  # noqa: E402


class SeededBelow:
    def __init__(self, seed):
        self.random = random.Random(seed)

    def __call__(self, upper):
        return self.random.randrange(upper)


class ScriptedBelow:
    def __init__(self, *values):
        self.values = list(values)

    def __call__(self, upper):
        value = self.values.pop(0)
        if not 0 <= value < upper:
            raise AssertionError(f"scripted value {value} is not below {upper}")
        return value


class KitTests(unittest.TestCase):
    def test_shared_browser_python_fixtures(self):
        cases = json.loads((ROOT / "fixtures" / "vectors.json").read_text(encoding="utf-8"))
        for case in cases:
            self.assertEqual(fixture_view(case), case["view"], case["name"])

    def test_contract_types_budget_and_sticky_failure(self):
        malformed = CardGame("uniform", SeededBelow("invalid"))
        with self.assertRaisesRegex(GameError, r"reveal\(None\)"):
            malformed.reveal(0)
        with self.assertRaisesRegex(GameError, r"reveal\(None\)"):
            malformed.reveal(None)
        for answer in (True, False, -1, 2, "0", None):
            invalid = CardGame("uniform", SeededBelow(repr(answer)))
            with self.assertRaisesRegex(GameError, "integer 0 or 1"):
                invalid.finish(answer)
        repeated = CardGame("almost", SeededBelow("repeat"))
        repeated.reveal(None)
        with self.assertRaisesRegex(GameError, "one reveal"):
            repeated.reveal(None)
        closed = CardGame("lazy", SeededBelow("closed"))
        closed.finish(0)
        with self.assertRaisesRegex(GameError, "already closed"):
            closed.reveal(None)

    def test_every_trial_has_fresh_state(self):
        states = set()
        for trial in range(100):
            game = CardGame("uniform", SeededBelow(f"fresh/{trial}"))
            states.add((game.bit, game.shift, game.reveal(None)["row"]))
        self.assertEqual({bit for bit, _, _ in states}, {0, 1})
        self.assertEqual({shift for _, shift, _ in states}, set(range(5)))

    def test_worked_program_matches_independently_enumerated_optima(self):
        expected = {"uniform": 0.5, "almost": 0.625, "lazy": 1.0}
        for mode, expected_rate in expected.items():
            wins = 0
            trials = 0
            total = sum(WEIGHTS[mode])
            for bit in (0, 1):
                for ticket in range(total):
                    game = CardGame(mode, ScriptedBelow(bit, ticket))
                    wins += int(game.finish(posterior(game)))
                    trials += 1
            self.assertEqual(wins / trials, expected_rate, mode)


if __name__ == "__main__":
    unittest.main()
