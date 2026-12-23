# Card Trick Challenge kit

The same games as the Challenge on the Card Trick page, for your own computer.
You need Python 3.10 or newer and nothing else.

## Start here

```bash
python run_game.py starters/adversary.py
```

Open `starters/adversary.py`, write your guess where it says `TODO`, and run it
again. Choose the dealer with `--mode` and the number of games with `--trials`
(default 100, at most 10,000).

## The game

Alice and Bob each hold one secret bit. Bob’s bit is always 0 here, so the
answer of the AND is always 0 and tells Bob nothing about Alice’s bit. You play
Bob and guess Alice’s bit.

Before the cut, the five cards lie in this row (S = spade, H = heart):

- Alice’s bit 0: `H S H S H`
- Alice’s bit 1: `S H H S H`

Then the dealer cuts the row by a secret depth d from 0 to 4. A cut by depth d
moves the first d cards to the end, so the row becomes `start[d:] + start[:d]`.
Your program sees only the row after the cut.

Each game draws a new fair bit for Alice (0 or 1, each half the time) and a
new secret depth from the dealer’s weights.

| `--mode` | Name on the page | Cut weights for depth 0, 1, 2, 3, 4 |
| --- | --- | --- |
| `uniform` (default) | Uniform cut (correct) | 1, 1, 1, 1, 1 |
| `almost` | Almost uniform — four depths | 1, 1, 1, 1, 0 |
| `lazy` | Lazy dealer — cuts 0 or 1 | 1, 1, 0, 0, 0 |

A weight of 0 means the dealer never uses that depth. Depths with equal weights
are equally likely.

## Your program

Write `def adversary(oracle) -> int:`.

- `view = oracle.reveal(None)` may be called once in each game. `view` is a
  dict: `view["row"]` is the row after the cut as text, such as `"SHSHH"`;
  `view["cut_weights"]` is the list of five weights above; `view["bob_bit"]`
  is always 0.
- Return the integer 0 or 1, your guess for Alice’s bit. `True` and `False`
  count as 1 and 0, as on the page.
- These helpers are in scope, as on the page: `hex`, `bytes`, `xor`, `blocks`,
  `concat`, `equal`, `complement` and `fill` (`bytes` is Python’s own).

A game is a win when your guess equals Alice’s bit. The first broken rule ends
the game and the whole batch, even when your program catches the error: a
`reveal` argument other than `None`, a second `reveal` call, a return value
other than 0 or 1, an error in your program, or more than 4 seconds for one
game. Such a game is never counted as a loss.

## What you see

`run_game.py` prints the page’s numbers: the success rate, the signed advantage
(2 × success rate − 1) with its Wilson 95% interval, your guesses for each of
Alice’s bits, and the gap between them. With 20 games or fewer it also prints
each game.

The worked solution `solutions/posterior.py` has these expected results. No
program can do better with these dealers:

| `--mode` | Success rate | Signed advantage |
| --- | --- | --- |
| `uniform` | 1/2 | 0 |
| `almost` | 5/8 | 1/4 |
| `lazy` | 1 | 1 |

A batch is a sample, so its numbers move around these values. They are results
for these three dealers only, not for every way of cutting real cards.

## What is in the kit

- `run_game.py`: plays the games. Your program runs in a separate Python
  process and gets an oracle with one method, `reveal`. Alice’s bit and the cut
  stay in the other process, as they stay outside your program on the page.
- `oracle.py` and `labkit/game.py`: the game, the same rules as the page.
- `labkit/helpers.py`: the helpers, the same file as on the page.
- `starters/adversary.py`: the starter from the page.
- `solutions/posterior.py`: the worked solution from the page.
- `fixtures/`: values and refusal texts that the page tests and the kit tests
  both check.
- `tests/test_kit.py`: run `python -m unittest discover -s tests`.

The kit never writes Alice’s bit, a cut depth or your program to a file or a
link.
