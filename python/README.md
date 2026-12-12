# Card Trick Challenge kit

This dependency-free Python 3.11+ kit mirrors the browser’s uniform,
four-depth and lazy-dealer five-card distinguishing games.

```bash
python run_game.py solutions/posterior.py --mode uniform --trials 1000
python run_game.py solutions/posterior.py --mode almost --trials 1000
python run_game.py solutions/posterior.py --mode lazy --trials 100
python -m unittest discover -s tests
```

Write `def adversary(oracle) -> int:`. Call `oracle.reveal(None)` exactly once
and return Alice’s hidden bit as the exact integer `0` or `1`. The view contains
only the five-symbol public row, the five public integer cut weights indexed by
left-cut depth, and Bob’s fixed bit 0.

The posterior-weight solution has exact optimal success 1/2 for the uniform
dealer, 5/8 for the four-depth dealer, and 1 for the lazy two-depth dealer. Each
trial samples a fresh fair Alice bit and a fresh secret cut. These results are
for the displayed finite dealer distributions; they are not claims about every
physical shuffle.

The helpers `hex`, `bytes`, `xor`, `blocks`, `concat`, `equal`, and
`complement` are in scope (`bytes` is Python’s built-in constructor). The kit
never writes hidden bits, cut depths, randomness or secret-bearing results to
links or persistent storage.
