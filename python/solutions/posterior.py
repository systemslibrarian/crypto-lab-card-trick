def adversary(oracle) -> int:
    view = oracle.reveal(None)
    row = view["row"]
    weights = view["cut_weights"]

    def probability(start):
        for shift in range(5):
            if start[shift:] + start[:shift] == row:
                return weights[shift]
        return 0

    return 1 if probability("SHHSH") > probability("HSHSH") else 0
