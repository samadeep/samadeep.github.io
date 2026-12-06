# Writing ideas: a menu, not a template

Techniques from writing he has pointed to. None of these is a rule (rules live in `CLAUDE.md`).
Pick two or three that fit the story a post is telling, and note in the PR which ones you used, so posts don't keep reaching for the same move.
Add an entry whenever he shares something he likes: the source, the move, and one line on when it fits.

## Openings

- **Questions before the idea** (Hitoshi Iba, Evolutionary Computation, ch. 1). Ask two or three concrete, everyday questions the idea secretly answers (the peacock's feathers, the giraffe's neck, the worker bee that serves a queen), each harder than the last. Then reveal: "we realize we are solving an optimization problem." Fits explainers where the reader has met the effect but not the concept.
- **A scene, then the idea** (Sharon Li, "Time in the Chaos"). A specific place and moment in two or three lines, then one short line for the beat, then the reflection. Fits posts with a real event behind them.
- **The surprising number first** (Cloudflare incident posts). One measured number that shouldn't be true, then "so who swallowed it?". Fits bugs and performance stories.
- **A toy you can poke** (PlanetScale, leaky bucket). Put the simulator near the top and tell the reader to play before explaining. Fits mechanisms that are easier felt than read.

## Building the idea

- **Name the concept last** (Iba). Let the reader feel the need for a word before giving it the word.
- **Concrete before abstract** (Karpathy, "Training a char-RNN": the `hello` example before softmax). One tiny worked example, then the general rule.
- **Dead ends shown** (Tao, Cloudflare). What looked right first, and why it failed.
- **We for reasoning, you for doing** (Iba). "We realize..." walks through an argument together; "you" is for what the reader runs or tries.

## Pacing

- **Long paragraph explains, one-liner lands** (Sharon Li). Alternate them; the short line is what you want felt.
- **Escalating examples, not a drumbeat**. Three items work when each is a different kind of puzzle (Iba's three questions); three lines in the same shape are slop.

## Evidence and trust

- **Numbered references and figures** (Lesley Zhou, "Constrained Creativity"). Cite where the claim is made; figures numbered, captions state the point.
- **Admit the limits** (Sharon Li: "I don't have definitive answers"). In his posts this lives in the closing limits box unless he gives a line in his own words.
