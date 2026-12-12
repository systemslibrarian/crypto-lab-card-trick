def adversary(oracle) -> int:
    """Return Alice's hidden bit, exactly 0 or 1."""
    view = oracle.reveal(None)
    # TODO: use only the public row and cut weights.
    _ = view
    return 0
