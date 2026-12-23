# Card Trick

**Five-card protocol · information-theoretic MPC · den Boer 1989**

Two players compute the AND of their secret bits using five physical playing cards — no
electronics, no computational assumptions, security from shuffle indistinguishability
alone. In the Challenge, students write a short Python program that guesses Alice's bit
from one revealed row, and measure how often it is right when the dealer cuts uniformly,
by only four depths, or by only 0 or 1.

---

## What It Is

An interactive implementation of **den Boer's five-card trick** (EUROCRYPT '89), a two-party
secure multi-party computation protocol for a single AND gate. Alice holds a secret bit
`a`, Bob holds a secret bit `b`, and between them they learn `a AND b` — and nothing else.

The whole protocol is a layout, a cut, and a predicate:

```
encoding      ♠♥ = 1        ♥♠ = 0
layout        [ E(a) ] [ ♥ ] [ E(¬b) ]
cut           rotate the five-card ring by a secret, uniform s ∈ Z5
read-off      the two ♠ are cyclically adjacent  ⟺  a AND b = 1
```

**The security model is what makes this worth building.** Nearly every other demo in the
Crypto Lab is *computationally* secure: safe because breaking it would take more
arithmetic than exists. This one is **information-theoretically** secure. The three input
pairs that produce an answer of 0 all start from rows that are rotations of one another,
so a uniform cut spreads all three over exactly the same five revealed rows at exactly the
same rate. The distributions an attacker would compare are **equal**, so no amount of
computing power, no future algorithm and no quantum computer helps — there is no quantity
for work to buy.

The AND output itself can tell an observer something about the inputs. For independent fair
bits, observing AND = 0 leaves three equally likely input pairs, so Alice's bit has probability
2/3 of being 0. The particular zero-output row supplies no further information under a uniform cut.

The state space is ten rows and five cuts, which is small enough to enumerate. Every
probability on the page is therefore a finished sum rather than a Monte Carlo estimate,
and the zeros are enumerated zeros rather than rounded ones.

**What is real:** the protocol logic, the read-off, the orbit partition, the
indistinguishability table, the posteriors, the total-variation distances, the mutual
information in bits, and the unbiased cut sampler (rejection sampling on the platform
CSPRNG, so `byte % 5` bias never enters).

**What is simulated:** the shuffle. A browser cannot cut a physical deck. "Cut at random"
draws from `crypto.getRandomValues`, and — unlike a real dealer — the page knows the answer
it drew. The exhibit says so on screen and offers a switch that stops printing it.

**What this does NOT prove:** that a shuffle in your hands is uniform; that neither player
peeked while the cards were face down; that nobody marked a back; that both players
actually encoded the bits they claimed. Those are physical assumptions the protocol
*makes* rather than defends. **Not production cryptography** — a teaching demo of a
protocol that computes one gate for two people at the same table.

---

## Exhibits

The five lesson exhibits are one argument, and the tab strip reads as its lesson path:
**perform it → prove it is correct → prove it is private → break the assumption →
compare the models.** A *Guided mode* control walks them in order; it is off by
default and puts your hands on the first control rather than merely selecting a tab.

1. **Perform** — the first screen *is* the trick. Two bit controls, five cards, one
   button. Reveal them, then change the cut with the cards still face up and watch the
   row move under an answer that does not. Directly below, **every cut at once**: five
   visibly different rows, one unmoved answer. The full six-step walkthrough — the
   encoding, each commitment, the dealer's heart, the cut drawn as two rings, the
   read-off — sits behind *Explain each step*, along with the glossary, the scoping
   caveats and the "play it honestly" switch that stops the page printing the cut depth.
2. **Correctness** — the permutation-group argument as a *transformation*. One row in
   the middle, five cut buttons, and two buckets that fill as you apply them; every
   result lands back in the group it started in, and you find that out by trying to make
   it not happen. The finished ten-row enumeration is behind *Show all 10 rows*, and the
   complete 4 × 5 table is recomputed live and diffed against hand-written vectors.
3. **Privacy** — the reading rule first: pick a revealed row, and see how often each of
   the three secrets that could explain it produces it. Scrub through all five and the
   three numbers stay locked at 20%. Then the full probability matrix, the pairwise
   total-variation distances, Bob's two situations kept carefully apart, and a posterior
   explorer.
4. **Break it** — the break-it-yourself exhibit, staged. First *does Bob win?* — a
   persistent uniform-dealer column beside your own. Then *which rows became the
   evidence*: the actual card rows, each labelled with what it tells an attacker, and the
   ones only one of Alice's bits can produce marked as proof. Mutual information, the
   bystander and the full table are one disclosure away, as is the derivation of why
   uniform is the *only* answer. Then **play Bob** against the computed ceiling.
5. **Compare** — attacker advantage against work spent, with the card line flat at an
   enumerated zero and the circuit line a generic κ-bit bound labelled as an
   illustration rather than a measurement. Closes with three conclusions that each point
   back at something you did on the page, an applied transfer question, where the
   research went next, and the Cipher Museum's Solitaire cipher as a contrast.
6. **Challenge** — write `def adversary(oracle) -> int:` in Python. Your program sees
   one row after a secret cut and guesses Alice's bit. Compare how likely the row is
   under each of her two layouts, then measure your success rate with the three public
   dealers; the best possible rates are 1/2, 5/8 and 1.

---

## Challenge: guess Alice's bit from one revealed row

The last tab is a Python exercise. Bob's bit is fixed at 0, so the AND answer is always
0 and says nothing about Alice's bit. Each game draws a fresh fair bit for Alice and a
fresh secret cut from one of three public dealers: *Uniform cut (correct)* (weights 1,
1, 1, 1, 1 for depths 0 to 4), *Almost uniform — four depths* (1, 1, 1, 1, 0) and
*Lazy dealer — cuts 0 or 1* (1, 1, 0, 0, 0).

- **What the program receives:** one call `oracle.reveal(None)` returns a dict with
  `row` (the five cards after the cut, such as `"SHSHH"`), `cut_weights` and
  `bob_bit` (always 0). Alice's bit, her row before the cut and the cut depth stay
  outside the program.
- **What it returns:** the integer 0 or 1, its guess for Alice's bit.
- **Win rule:** a game is won when the guess equals Alice's bit. A second `reveal`
  call, an argument other than `None`, any other answer, an error or more than
  4 seconds stops the batch as an error, never as a loss.
- **Predicted results:** the worked solution compares the dealer's weight for the
  row under each of Alice's two layouts. It reaches 1/2, 5/8 and 1, the best possible
  success rates for the three dealers; the starter, which always answers 0, reaches
  1/2 with every dealer.
- **Kit:** the page offers `card-trick-python-kit.zip`, the same games for your own
  computer (`python run_game.py starters/adversary.py --mode almost`). Your program
  runs there in a separate Python process, as it runs in a separate worker on the page.

---

## When to Use It

**Use the five-card trick when** you want to demonstrate what "information-theoretically
secure" means to somebody who has only ever met computational security — it is the
shortest path from "safe because it would take too long" to "safe because there is nothing
there". It is also a genuine research object: card-based cryptography is an active field,
and this protocol is its origin point.

**Do NOT use it** for anything real. It computes one AND gate, for exactly two people, who
must be in the same room, with a deck of cards and a dealer both of them trust to cut
uniformly. In this den Boer protocol, turning the cards face up reveals the AND result.
A circuit that needs a hidden intermediate value therefore cannot use that output.
Committed-format card protocols use different shuffle and reveal rules to leave the result
face down, ready to serve as an input to the next gate.

**Do NOT conclude** that information-theoretic security is strictly better than
computational security. It is strictly *stronger as an assumption* and, here, bought with
a protocol that computes one bit and needs a trusted human. The trade is real in both
directions.

---

## Live Demo

**https://systemslibrarian.github.io/crypto-lab-card-trick/**

You can:

- Set Alice's and Bob's secret bits and step through the deal, the cut and the reveal.
- Choose the cut yourself, or draw one uniformly, and confirm the answer never moves.
- Read the exact probability of every revealed row for every pair of secrets, and check
  that the three answer-0 rows are identical.
- Make the dealer sloppy and watch the guarantee collapse — including the case where the
  cut is random and useless.
- Play Bob and compare your observed score with the best expected success rate for the chosen dealer. A secret uniform cut gives Bob 50% when he holds 0 and Alice’s bit is fair.
- Compare the whole thing with a garbled circuit as the attacker's budget grows.
- Write and run a Python distinguisher in the browser, or download the matching
  dependency-free Python kit for home practice.

---

## What Can Go Wrong

| Failure | What happens | Where you can see it |
| --- | --- | --- |
| **The cut is not uniform** | Alice's two layouts sit three cut positions apart, so the rows Bob sees are the cut distribution and the cut distribution rotated by three. They match only when the distribution is invariant under rotation by 3 — and 3 generates Z5, so only the uniform cut qualifies. | *Break it*, every preset |
| **The cut is random but lopsided** | "Random" is not the requirement. A dealer who cuts by 0 or 1, each half the time, puts Alice's 0 on two rows and her 1 on two entirely different rows: disjoint supports, one look, 100%. | *Break it*, “Lazy dealer” |
| **The cut is nearly uniform** | Any bias loses perfect privacy. The size of the advantage varies continuously: four equally likely depths give Bob 62.5% success; weights of 9, 10, 10, 10 and 10 give 25/49, about 51.0%. With two independent cuts from the four-depth preset before one reveal, the net depths 0 through 4 occur 3, 3, 3, 4 and 3 times among 16 equally likely pairs. Bob’s best success rate is then 17/32 (53.125%). | *Break it*, “Almost uniform” |
| **A player peeks at a face-down card** | A peek can reveal extra information. What it reveals depends on the card and when it is seen. The proof assumes hidden faces, indistinguishable backs, correct placement and a secret uniform cut. | Stated in-page; deliberately not modelled |
| **A player miscommits** | Encoding the wrong bit changes the answer without changing anything an observer could detect. Correctness here assumes honest placement — this is an honest-but-curious protocol, not a malicious-secure one. | Stated in-page |
| **Confusing the output with a leak** | Bob holding 1 learns Alice's bit from the answer alone. Reporting that as a protocol leak is the standard way this gets explained badly, and it would make every AND protocol look broken. | *Privacy*, the two Bob cards |

---

## Real-World Usage

Card-based cryptography is a small but live research area. den Boer's 1989 construction
started it; Mizuki, Kumamoto and Sone's four-card AND (ASIACRYPT 2012) reduced the deck, at
the cost of two shuffles instead of one — a random bisection cut of the row, then a random
cut of the middle pair; Alexander Koch's [*The Landscape of Optimal Card-based
Protocols*](https://eprint.iacr.org/2018/951) collects the card-minimal protocols, the
shuffle restrictions they need, and the lower bounds on how few cards a gate can need. The
practical uses are education, unplugged-computing outreach, and
low-tech settings where a physical procedure is more trustworthy to its participants than a
computer they cannot inspect.

The idea it teaches is not niche at all. Information-theoretic security is the security
model of the one-time pad, of Shamir secret sharing below its threshold, and of the privacy
guarantees inside several MPC protocols. Those systems are secure for the same reason this
one is: an adversary is comparing distributions that are equal, so the question of how much
computation they have never arises.

---

## How to Run Locally

```bash
git clone https://github.com/systemslibrarian/crypto-lab-card-trick.git
cd crypto-lab-card-trick
npm install
npm run dev        # http://localhost:5173/crypto-lab-card-trick/
```

```bash
npm test           # unit tests, incl. the protocol KATs
npm run test:python # dependency-free Challenge kit
npm run build      # typecheck + production build
npm run test:a11y  # WCAG 2.1 A/AA gate in the dark theme at two widths + Chromium flows
npm run test:e2e:all   # every flow across Chromium, Firefox and WebKit
```

The downloadable `python/` kit contains `oracle.py`, `run_game.py`, the starter, the
worked solution, shared browser/Python fixtures and its own tests. It plays the page's
fresh-bit, fresh-cut games, runs the student program in a separate Python process with
the page's 4-second limit, and reports the success rate, the signed advantage with its
Wilson interval, and the guesses for each of Alice's bits.

---

## Primary Sources

<!-- BEGIN GENERATED FURTHER READING -->

The research papers and specifications behind this lab: where each construction comes from, the attacks and analyses that test it, and the standards it follows. Each note says what that source adds to this lab.

- **Perform and Correctness — the original protocol.** Bert den Boer, “More Efficient Match-Making and Satisfiability The Five Card Trick,” Lecture Notes in Computer Science (EUROCRYPT ’89), 1990, pp. 208–217. [doi:10.1007/3-540-46885-4_23](https://doi.org/10.1007/3-540-46885-4_23). Perform and Correctness: The EUROCRYPT ’89 paper that introduced the five-card trick, in which two players learn the AND of their secret bits from five cards with identical backs and one random cut; Perform runs that protocol, Correctness and Privacy check it, and Break it attacks the cut.
- **Perform and Correctness.** Takaaki Mizuki, Michihito Kumamoto and Hideaki Sone, “The Five-Card Trick Can Be Done with Four Cards,” Lecture Notes in Computer Science, 2012, pp. 598–606. [doi:10.1007/978-3-642-34961-4_36](https://doi.org/10.1007/978-3-642-34961-4_36). Perform and Correctness: Section 1.1 and the protocol show how the later four-card construction changes both the shuffle and read-off rather than merely shrinking this five-card cut.
- **Perform and Correctness.** Alexander Koch, Stefan Walzer and Kevin Härtel, “Card-Based Cryptographic Protocols Using a Minimal Number of Cards,” Lecture Notes in Computer Science, 2015, pp. 783–807. [doi:10.1007/978-3-662-48797-6_32](https://doi.org/10.1007/978-3-662-48797-6_32). Perform and Correctness: The construction and lower-bound sections distinguish committed-format protocols from this open-reveal five-card procedure.
- **Break it, Challenge.** Do Hyun Kim and Ahmet Cetinkaya, “Confidentiality in a Card-Based Protocol Under Repeated Biased Shuffles,” arXiv, 2025. [doi:10.48550/arxiv.2511.05111](https://doi.org/10.48550/arxiv.2511.05111). Break it: Sections 2–4 state the fair-input, fixed-player and repeated biased-shuffle model needed to interpret biased-cut leakage. Challenge: The paper studies den Boer’s five-card trick when the cut is biased, and gives the chance that one player guesses the other player’s bit correctly. This Challenge measures that chance for three fixed dealers.
- **Break it — players who deviate.** Alexander Koch and Stefan Walzer, “Foundations for Actively Secure Card-Based Cryptography,” 10th International Conference on Fun with Algorithms (FUN 2021), LIPIcs 157, 2020, pp. 17:1–17:23. [doi:10.4230/LIPIcs.FUN.2021.17](https://doi.org/10.4230/LIPIcs.FUN.2021.17). Break it: This page assumes honest-but-curious players and a dealer both trust to cut fairly; the paper drops that disclaimer for players who deviate from the protocol, and shows how uniform closed shuffles, the class a uniform random cut belongs to, can be carried out in an actively secure way with a linear number of helping cards.
- **Compare — the computational route.** Oded Goldreich, Silvio Micali and Avi Wigderson, “How to Play ANY Mental Game,” Proceedings of the 19th Annual ACM Symposium on Theory of Computing (STOC ’87), 1987, pp. 218–229. [doi:10.1145/28395.28420](https://doi.org/10.1145/28395.28420). Compare: Where the cards compute one AND gate for two players, this paper gives a polynomial-time way to turn any game with any number of players into a protocol that leaks no partial information provided most players are honest, the general result on the computational side of the Compare table.
- **Compare.** Alexander Koch, “The Landscape of Optimal Card-based Protocols,” Cryptology ePrint Archive, Report 2018/951, 2018. [Official source (no DOI)](https://eprint.iacr.org/2018/951). Compare: The introduction and Table 1 compare card count, runtime and shuffle restrictions across optimal committed-format protocols.

<!-- END GENERATED FURTHER READING -->

The list lives in `src/reading.json` and is written here and into the page by
`npm run reading:write`; `docs/doi-verification.json` holds one bibliographic
record per DOI.

---

## Related Demos

<!-- BEGIN GENERATED RELATED DEMOS -->

- [Garbled Gate](https://systemslibrarian.github.io/crypto-lab-garbled-gate/)
- [OT Gate](https://systemslibrarian.github.io/crypto-lab-ot-gate/)
- [OTP Vault](https://systemslibrarian.github.io/crypto-lab-otp-vault/)
- [Shamir Gate](https://systemslibrarian.github.io/crypto-lab-shamir-gate/)

<!-- END GENERATED RELATED DEMOS -->

Also: [Cipher Museum: Solitaire](https://ciphermuseum.com/ciphers/solitaire.html) — a deck of
cards used the other way round, as a hand cipher. Computationally secure, and with
measurable biases found since.

---

## Build & Verify

**154 unit tests** (Vitest), all passing:

| File | Tests | What it checks |
| --- | --- | --- |
| `src/cards/protocol.test.ts` | 26 | Encoding is one-to-one and uses the same two cards for both bits; the cut is a Z5 action; adjacency survives every cut; the protocol computes AND for all 4 × 5 cases; the three answer-0 pairs reach identical row sets. |
| `src/cards/vectors.test.ts` | 32 | The **KATs** — all 20 rows of the protocol table plus the orbit and leakage vectors. |
| `src/cards/analysis.test.ts` | 45 | Reveal distributions, total variation, the closed form TV(w, w∘τ³), leakage in bits, posteriors, the observer's advantage, and the row-by-row evidence view — including 200 randomised distributions checking that only the uniform cut leaks nothing, and a check that the evidence rows sum back to exactly the headline advantage. |
| `src/cards/necklace.test.ts` | 15 | The orbit partition: two blocks of five, closed under the cut, constant output within a block. |
| `src/cards/shuffle.test.ts` | 21 | Rejection sampling discards the six byte values 250–255, so the 250 that remain map evenly onto the five cuts; the weighted sampler never returns an unweighted depth and never silently falls back to "no cut". |
| `src/challenge/card-trick.test.ts` | 10 | Shared browser/Python fixtures, exact optimal rates, hidden-bit and cut sampling from `crypto.getRandomValues`, public-view schema, the game record and transcript, refusals with the kit's texts, and kit alignment. |
| `src/python-kit.test.ts` | 2 | The kit ships the page's starter, worked solution and helpers, and the page's dealer weights and time limit. |
| `src/reading.test.ts` | 3 | Pinned DOI/official-source order, real exhibit identifiers, decimal-safe Challenge notes and README synchronization. |

**23 Python kit tests** (`npm run test:python`): the shared fixtures and refusal texts,
the worked solution's exact 1/2, 5/8 and 1 by enumeration, the control and the starter
at 1/2, fresh bits and cuts from `secrets`, every refusal and the 4-second limit, a
caught refusal or a caught error before sending still ending the game, and `True` and
`False` as on the page. A program
that searches the heap and the stack for the game finds it when the game is in its own
process, and finds nothing through `run_game.py`; replacing the random source changes
nothing either. `run_game.py` is also run as a command.

**21 deliberate mistakes** in the Challenge game (`npm run test:student-mutations`):
each one must make its named unit test fail; the last run is recorded in
`docs/evidence/student-challenge-mutations.json`.

**Known-answer tests.** den Boer's protocol is physical, so no vector file exists to
download. `src/cards/vectors.ts` is the honest equivalent: the **entire** input/output
table — four input pairs × five cut depths = **20 known answers** — hand-written from the
paper's construction, importing nothing from the implementation, plus the two orbits and
four hand-derived leakage figures. The *Why It Works* exhibit re-runs that comparison in
the browser and shows the result.

The existing **30 exhibit end-to-end scenarios**, plus the Challenge and Further reading
browser gates, run in Chromium at desktop and mobile widths; the original exhibit flows also run in Firefox,
and in WebKit. These Playwright checks gate the deployment and assert that each exhibit renders
its result, that the leak/no-leak semantics reach the DOM, and that no exhibit scrolls the
page sideways at 320px or at 200% zoom. One of them is a layout guard with teeth: **a
complete card row and the reveal button must sit inside the first 844px of a 390px-wide
screen.** An early version of this page put the first card 2688px down — more than three
phone screens below the hero — and no amount of correctness made up for it.

**Accessibility gate.** The production build is driven the way a visitor drives it — the
guided tour started and exited, the stage cut and revealed with every bit combination and
every cut depth, the walkthrough opened by its summary and walked, the orbit applied from
both starting groups, every dealer preset plus a hand-built distribution, both answers of
the guessing game, the chart moved across its crossover at every security parameter, and
every exit question and the matching task answered wrong and then right — and **scanned
after every single step**, in the supported dark theme at 1280px and 380px. Tabs are switched (including
by ArrowRight on the tablist), never un-hidden; disclosures are opened by their summaries;
and nothing is injected into the page, so the lab's own `prefers-reduced-motion` block is
exercised rather than bypassed. `violations` is not the whole oracle — the gate also fails
on axe's `incomplete` bucket, on an arithmetic composite-aware contrast measurement that
covers the SVG chart's own glyphs (they live inside a `role="img"`, where axe's contrast
rule never looks), on text-control border contrast (WCAG 1.4.11), on any scrolling region
with no keyboard route, on any horizontal document overflow, and on any visible text left
at `opacity: 0`. The GitHub Pages deploy is blocked if it fails. State is never
carried by colour alone — every verdict is icon + word + colour, every card shows its pip
glyph and an off-screen suit name, and the comparison chart's two series differ in dash
pattern and carry direct labels as well as hue.

**Numerical presentation.** The protocol states, the ten rows and the twenty known
answers are discrete and exact. The probabilities and information figures on screen are
IEEE-754 floating point, and the page treats magnitudes below 1e-12 as zero so display
noise never reads as a leak. That tolerance is a presentation detail — it is not a
security parameter, and the protocol has none.

**Performance.** Nothing here is expensive: the state space is 10 rows × 5 cuts, so every
table, posterior and leakage figure is an exact enumeration computed in well under a
millisecond. There is no sampling anywhere on the page except the guessing game's dealt
rounds, which are single draws from the CSPRNG.

---

*Part of the [Crypto Lab](https://crypto-lab.systemslibrarian.dev/) suite.*

*"So whether you eat or drink or whatever you do, do it all for the glory of God." — 1 Corinthians 10:31*
