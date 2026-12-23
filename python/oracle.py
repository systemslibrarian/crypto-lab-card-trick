"""The games of this kit: create_game() makes one fresh game, as the page does for every game.

run_game.py calls create_game() and keeps the game in its own process. Your
program only gets an oracle with one method, reveal.
"""

from labkit.game import MODES, CardGame, GameError, fixture_view

EXERCISES = MODES


def create_game(mode="uniform", randbelow=None):
    """Create one fresh game: a new fair bit for Alice and a new secret cut."""
    return CardGame(mode) if randbelow is None else CardGame(mode, randbelow)


__all__ = ["EXERCISES", "CardGame", "GameError", "create_game", "fixture_view"]
