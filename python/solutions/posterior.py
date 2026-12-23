def adversary(oracle) -> int:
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
