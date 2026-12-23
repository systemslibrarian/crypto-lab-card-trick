def adversary(oracle) -> int:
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
