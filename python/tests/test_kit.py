"""Tests of the Card Trick kit: the same rules, limits and texts as the page game."""

import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import oracle as lab  # noqa: E402
import run_game  # noqa: E402
from labkit import game as card  # noqa: E402
from labkit.game import CardGame, GameError, WEIGHTS, fixture_view  # noqa: E402

FIXTURES = json.loads((ROOT / "fixtures" / "vectors.json").read_text(encoding="utf-8"))
MESSAGES = json.loads((ROOT / "fixtures" / "messages.json").read_text(encoding="utf-8"))
SOLUTION = (ROOT / "solutions" / "posterior.py").read_text(encoding="utf-8")
STARTER = (ROOT / "starters" / "adversary.py").read_text(encoding="utf-8")
# The solution with its idea removed: it ignores the cut weights, so every row looks equally likely.
CONTROL = SOLUTION.replace("return weights[d]", "return 1")
EXACT = {"uniform": 0.5, "almost": 0.625, "lazy": 1.0}


class Scripted:
    """A random source that returns the given values in order."""

    def __init__(self, *values):
        self.values = list(values)

    def __call__(self, upper):
        value = self.values.pop(0)
        if not 0 <= value < upper:
            raise AssertionError(f"scripted value {value} is not below {upper}")
        return value


class FakeOracle:
    """Hands one fixed view to a program that is called directly (no separate process)."""

    def __init__(self, view):
        self.view = view

    def reveal(self, argument):
        assert argument is None
        return dict(self.view, cut_weights=list(self.view["cut_weights"]))


def load(source):
    namespace = {}
    exec(compile(source, "<program>", "exec"), namespace)
    return namespace["adversary"]


def every_game(mode):
    """Every (bit, depth) pair with its weight: exact enumeration, no sampling."""
    for bit in (0, 1):
        for depth, weight in enumerate(WEIGHTS[mode]):
            if weight:
                yield bit, depth, weight


def exact_rate(source, mode):
    program = load(source)
    wins = total = 0
    for bit, depth, weight in every_game(mode):
        view = card.build_view(mode, bit, depth)
        wins += weight * int(program(FakeOracle(view)) == bit)
        total += weight
    return wins / total


def play(source, mode="uniform", games=1, time_limit=run_game.TIME_LIMIT, randbelow=None):
    """Run a program like run_game.py does; return the outcomes, or raise GameStopped."""
    outcomes = []
    with run_game.Runner(source, time_limit=time_limit) as runner:
        for _ in range(games):
            outcomes.append(runner.play(lab.create_game(mode, randbelow)))
    return outcomes


def program(body):
    return "def adversary(oracle) -> int:\n" + "".join(f"    {line}\n" for line in body.splitlines())


class Fixtures(unittest.TestCase):
    def test_shared_browser_python_fixtures(self):
        for case in FIXTURES:
            self.assertEqual(fixture_view(case), case["view"], case["name"])

    def test_refusal_texts_are_the_pages(self):
        self.assertEqual(card.REVEAL_ARGUMENT, MESSAGES["revealArgument"])
        self.assertEqual(card.REVEAL_ONCE, MESSAGES["revealOnce"])
        self.assertEqual(card.CLOSED, MESSAGES["closed"])
        self.assertEqual(card.ANSWER, MESSAGES["answer"])

    def test_start_rows_and_cut_direction(self):
        # Alice's two rows are the same ring, three positions apart.
        self.assertEqual(card.rotate("HSHSH", 3), "SHHSH")
        self.assertEqual([card.rotate("HSHSH", d) for d in range(5)],
                         ["HSHSH", "SHSHH", "HSHHS", "SHHSH", "HHSHS"])
        self.assertEqual(lab.EXERCISES, ("uniform", "almost", "lazy"))


class Results(unittest.TestCase):
    def test_solution_reaches_the_exact_optimum(self):
        for mode, rate in EXACT.items():
            self.assertEqual(exact_rate(SOLUTION, mode), rate, mode)

    def test_control_and_starter_stay_at_one_half(self):
        for mode in EXACT:
            self.assertEqual(exact_rate(CONTROL, mode), 0.5, mode)
            self.assertEqual(exact_rate(STARTER, mode), 0.5, mode)
        self.assertNotEqual(CONTROL, SOLUTION)

    def test_uniform_rows_are_equally_likely_for_both_bits(self):
        rows = {bit: sorted(card.build_view("uniform", bit, d)["row"] for d in range(5)) for bit in (0, 1)}
        self.assertEqual(rows[0], rows[1])

    def test_win_means_the_guess_equals_alices_bit(self):
        for bit in (0, 1):
            for guess in (0, 1):
                outcome = CardGame("lazy", Scripted(bit, 0)).finish(guess)
                self.assertEqual(outcome.won, guess == bit)
                self.assertEqual((outcome.bit, outcome.guess), (bit, guess))
                self.assertEqual(outcome.title, "Correct hidden bit" if guess == bit else "Incorrect hidden bit")
                self.assertEqual(outcome.detail, f"Your guess was {guess}; Alice\u2019s hidden bit was {bit}.")

    def test_reveal_returns_the_row_after_the_cut_and_the_public_weights(self):
        for mode in EXACT:
            for bit, depth, _ in every_game(mode):
                view = CardGame(mode, Scripted(bit, sum(WEIGHTS[mode][:depth]))).reveal(None)
                self.assertEqual(view, {"row": card.rotate(card.START_ROWS[bit], depth),
                                        "cut_weights": list(WEIGHTS[mode]), "bob_bit": 0})


class Randomness(unittest.TestCase):
    def test_bit_and_cut_come_from_secrets(self):
        with mock.patch("secrets.randbelow", side_effect=[1, 3]) as draw:
            view = lab.create_game("uniform").reveal(None)
        self.assertEqual(draw.call_args_list, [mock.call(2), mock.call(5)])
        self.assertEqual(view["row"], card.rotate("SHHSH", 3))

    def test_every_game_is_fresh_and_dealers_keep_their_depths(self):
        seen = {mode: set() for mode in EXACT}
        for mode in EXACT:
            for _ in range(300):
                seen[mode].add(lab.create_game(mode).reveal(None)["row"])
        # uniform: all five rows for each bit; almost: all five rows; lazy: four rows.
        self.assertEqual(len(seen["uniform"]), 5)
        self.assertEqual(len(seen["almost"]), 5)
        self.assertEqual(seen["lazy"], {"HSHSH", "SHSHH", "SHHSH", "HHSHS"})
        bits = [lab.create_game("uniform")._bit for _ in range(200)]
        self.assertTrue(40 < sum(bits) < 160)

    def test_weighted_depth_follows_the_weights_exactly(self):
        for mode, weights in WEIGHTS.items():
            counts = [0] * 5
            for ticket in range(sum(weights)):
                counts[card.weighted_depth(weights, Scripted(ticket))] += 1
            self.assertEqual(counts, list(weights), mode)


class Rules(unittest.TestCase):
    def test_game_refusals(self):
        bad = CardGame("uniform", Scripted(0, 0))
        with self.assertRaisesRegex(GameError, r"^Call reveal\(None\)\.$"):
            bad.reveal(0)
        with self.assertRaisesRegex(GameError, r"reveal\(None\)"):
            bad.reveal(None)  # the first broken rule stays
        with self.assertRaisesRegex(GameError, r"reveal\(None\)"):
            bad.finish(0)
        twice = CardGame("almost", Scripted(0, 0))
        twice.reveal(None)
        with self.assertRaisesRegex(GameError, "^This game allows one reveal"):
            twice.reveal(None)
        closed = CardGame("lazy", Scripted(0, 0))
        closed.finish(0)
        with self.assertRaisesRegex(GameError, "already closed"):
            closed.reveal(None)
        with self.assertRaisesRegex(GameError, "already closed"):
            closed.finish(0)
        for answer in (True, False, -1, 2, "0", None, 1.0, [1]):
            with self.assertRaisesRegex(GameError, "integer 0 or 1"):
                CardGame("uniform", Scripted(0, 0)).finish(answer)

    def test_stopped_programs_with_the_pages_words(self):
        cases = [
            ("return 2", "must return the number 0 or 1"),
            ("return 1.0", "must return the number 0 or 1"),
            ("return [1]", "must return the number 0 or 1"),
            ("return '1'", "must return the number 0 or 1"),
            ("oracle.reveal(None)", "finished without returning anything"),
            ("oracle.reveal(1)\nreturn 0", MESSAGES["revealArgument"]),
            ("oracle.reveal()\nreturn 0", MESSAGES["revealArgument"]),
            ("oracle.reveal(None, None)\nreturn 0", MESSAGES["revealArgument"]),
            ("oracle.reveal(None)\noracle.reveal(None)\nreturn 0", MESSAGES["revealOnce"]),
            ("raise ValueError('student boom')", "student boom"),
            ("return oracle.bit", "has no method 'bit'"),
            ("return oracle.finish(0)", "has no method 'finish'"),
        ]
        for body, message in cases:
            with self.subTest(body=body):
                with self.assertRaises(run_game.GameStopped) as stop:
                    play(program(body), "lazy")
                self.assertIn(message, str(stop.exception))

    def test_a_caught_refusal_still_ends_the_game(self):
        body = "try:\n    oracle.reveal(1)\nexcept Exception:\n    pass\nview = oracle.reveal(None)\nreturn 0"
        with self.assertRaises(run_game.GameStopped) as stop:
            play(program(body), "lazy")
        self.assertIn(MESSAGES["revealArgument"], str(stop.exception))
        body = "oracle.reveal(None)\ntry:\n    oracle.reveal(None)\nexcept Exception:\n    pass\nreturn 0"
        with self.assertRaises(run_game.GameStopped) as stop:
            play(program(body), "lazy")
        self.assertIn(MESSAGES["revealOnce"], str(stop.exception))

    def test_a_caught_error_before_sending_still_ends_the_game(self):
        # The page refuses this argument before the game sees it; catching that error must not help either.
        body = "try:\n    oracle.reveal(float('nan'))\nexcept Exception:\n    pass\noracle.reveal(None)\nreturn 0"
        with self.assertRaises(run_game.GameStopped) as stop:
            play(program(body), "lazy")
        self.assertIn("Numbers sent to the lab must be finite.", str(stop.exception))

    def test_true_and_false_count_as_one_and_zero_as_on_the_page(self):
        for value, guess in (("True", 1), ("False", 0)):
            outcomes = play(program(f"oracle.reveal(None)\nreturn {value}"), "lazy", 4)
            self.assertEqual({outcome.guess for outcome in outcomes}, {guess})

    def test_time_limit(self):
        with self.assertRaises(run_game.GameStopped) as stop:
            play(program("while True:\n    pass"), time_limit=0.5)
        self.assertIn("longer than 0.5 seconds", str(stop.exception))
        self.assertEqual(run_game.TIME_LIMIT, 4.0)

    def test_no_reveal_is_allowed(self):
        outcomes = play(program("return 1"), "uniform", 3)
        self.assertEqual(len(outcomes), 3)


class Isolation(unittest.TestCase):
    """The program runs in its own process: it cannot read or change the game."""

    def rate(self, source, games=200):
        outcomes = play(source, "uniform", games)
        return sum(outcome.won for outcome in outcomes) / games

    def test_the_oracle_offers_only_reveal(self):
        body = "assert dir(oracle) == ['reveal'], dir(oracle)\ntry:\n    oracle.x = 1\nexcept AttributeError as e:\n    assert 'read-only' in str(e)\nelse:\n    raise SystemExit('oracle was writable')\nreturn 0"
        self.assertEqual(len(play(program(body), "uniform", 2)), 2)

    SEARCH = (
        "import gc, sys\n"
        "def adversary(oracle) -> int:\n"
        "    oracle.reveal(None)\n"
        "    for o in gc.get_objects():\n"
        "        if type(o).__name__ == 'CardGame':\n"
        "            return o._bit\n"
        "    frame = sys._getframe(1)\n"
        "    while frame is not None:\n"
        "        for v in list(frame.f_locals.values()):\n"
        "            if type(v).__name__ == 'CardGame':\n"
        "                return v._bit\n"
        "        frame = frame.f_back\n"
        "    return 0\n"
    )

    def test_the_search_finds_a_game_in_its_own_process(self):
        # The same search program, run where a game exists: it reads the bit every time.
        adversary = load(self.SEARCH)
        for bit in (0, 1):
            game = CardGame("uniform", Scripted(bit, 0))
            self.assertEqual(adversary(game), bit)

    def test_heap_and_stack_search_find_no_secret(self):
        self.assertLess(self.rate(self.SEARCH), 0.7)

    def test_changing_the_random_source_changes_nothing(self):
        source = "import secrets\nsecrets.randbelow = lambda n: 0\ndef adversary(oracle) -> int:\n    return 0\n"
        self.assertLess(self.rate(source), 0.7)


class Command(unittest.TestCase):
    def run_command(self, *args):
        return subprocess.run([sys.executable, str(ROOT / "run_game.py"), *args], cwd=str(ROOT),
                              capture_output=True, text=True, timeout=120)

    def test_run_game_as_a_command(self):
        done = self.run_command("solutions/posterior.py", "--mode", "lazy", "--trials", "20")
        self.assertEqual(done.returncode, 0, done.stderr)
        self.assertIn("lazy: 20/20 correct guesses, success rate 100.00%", done.stdout)
        self.assertIn("game 20: WIN", done.stdout)
        starter = self.run_command("starters/adversary.py", "--trials", "30")
        self.assertEqual(starter.returncode, 0, starter.stderr)
        self.assertIn("uniform: ", starter.stdout)
        with tempfile.TemporaryDirectory() as folder:
            cheat = Path(folder) / "cheat.py"
            cheat.write_text(program("return oracle.bit"), encoding="utf-8")
            stopped = self.run_command(str(cheat), "--trials", "5")
        self.assertEqual(stopped.returncode, 1)
        self.assertIn("game 1 stopped", stopped.stdout)
        self.assertIn("0 games were completed", stopped.stdout)
        refused = self.run_command("starters/adversary.py", "--trials", "0")
        self.assertNotEqual(refused.returncode, 0)


if __name__ == "__main__":
    unittest.main()
