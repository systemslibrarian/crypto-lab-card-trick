"""Public constructor and shared fixture adapter."""

from labkit.game import CardGame, fixture_view


def create_game(mode="uniform", randbelow=None):
    """Create one fresh five-card distinguishing game."""
    return CardGame(mode) if randbelow is None else CardGame(mode, randbelow)


__all__ = ["create_game", "fixture_view"]
