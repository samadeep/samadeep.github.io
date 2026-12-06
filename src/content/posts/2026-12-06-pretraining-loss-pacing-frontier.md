---
title: 'Can One Number Pace the AI Race?'
description: 'OpenAI and Anthropic published their pretraining loss curves. What pretraining loss measures, why the two curves cannot be compared, and why RL gains hide from it.'
hook:
  stat: 'Δloss 0.002 → +22'
  caption: 'GPT-4o to o3: loss barely moved, capability jumped 22 points'
date: '2026-12-06'
topic: ai
series: under-the-hood
tags: [pretraining-loss, scaling-laws, ai-policy]
---

<aside class="tldr">

**TL;DR** Two labs drew their progress as one falling line each. Someone put both lines on one chart, and the internet started picking a winner. But the two lines are in different units, and one of the biggest capability jumps of the last two years barely shows up on either. One number can tell you a lot. It just can't be the speed limit.

</aside>

A chart went round this week. Two lines, one orange, one blue, both falling.

"OpenAI vs. Anthropic: Pretraining Loss Trends." Each lab's 2025 model is set to 100. By the right edge, OpenAI's unreleased model sits at about 81 and Anthropic's at about 83.

So OpenAI is ahead?

The chart can't tell you. Its own footnote says so, in small grey type.

The interesting part is why. And why the people who published those curves are arguing about whether the curve should run the industry at all.

## Two posts, ten days apart

On 22 November, OpenAI's chief scientist Jakub Pachocki published OpenAI's pretraining loss going back to GPT-3.5[^pachocki].

His claim: this one number is the best guide to how fast AI is moving. He proposed that labs agree on "common limits" based on it.

On 4 December, Anthropic's Jared Kaplan answered with Anthropic's own curve[^kaplan]. Same idea, different conclusion: loss is a fine research tool and a poor brake.

The overlay chart stitched those two figures together. Kaplan's post had kept them apart on purpose.

## What loss actually measures

Pretraining teaches a model one thing: guess the next token.

Loss scores the guess. Show the model held-out text it never trained on. For each token, take the probability it gave the right answer and compute $-\ln p$. Average over every token.

A model that's sure and right scores near 0. A model that spreads its bets scores higher.

$$
L = -\frac{1}{N}\sum_{i=1}^{N} \ln p_\theta(x_i \mid x_{<i})
$$

That's cross-entropy, in nats per token. Exponentiate it and you get perplexity: how many tokens the model is effectively choosing between at each step. "Log-perplexity" and "loss" are the same number.

OpenAI's milestones on its own held-out set: GPT-3.5 at about 0.99, GPT-4 at about 0.91, and a 2026 model at about 0.76[^pachocki].

<details>
<summary>The math: why loss has a floor</summary>

Text has real randomness. After "The capital of France is", the next token is nearly certain. After "My favourite colour is", it isn't, and no model can know.

So loss splits into two parts:

$$
L = E + R
$$

$E$ is the entropy of the text itself, the floor nobody beats. $R$ is what better training can still remove.

Scaling-law papers fit $R$ as a power law in model size and data, with $E$ as a fitted constant[^chinchilla]. The floor depends on the dataset. Code is more predictable than chat. Your own codebase is different from someone else's.

</details>

## Why the two lines can't share an axis

Here's the catch. Each lab measures loss on its own private dataset.

Kaplan's figure says it plainly: the datasets and units differ, so the heights don't compare[^kaplan]. Anthropic's axis runs roughly 0.22 to 0.32. OpenAI's runs roughly 0.70 to 1.00.

Indexing both to 100 looks like a fix. It isn't.

```fig title="Indexing to 100 hides the floor, and the floor decides how far the line can fall" alt="Two panels. Left panel, what the overlay suggests: one shared axis, OpenAI index 81 and Anthropic index 83, an arrow labelled OpenAI ahead. Right panel, what was measured: OpenAI loss about 0.70 to 1.00 on OpenAI's held-out code; Anthropic loss about 0.22 to 0.32 on Anthropic's held-out code; each has its own unknown floor E; an arrow between them labelled no common unit."
layout stack
panel what the overlay suggests
row
oa: peer "OpenAI\nindex 81"
an: peer "Anthropic\nindex 83"
row
v: deny "OpenAI ahead?" span 2
oa -> v "same axis"
an -> v "same axis"
panel what was measured
row
ol: worker "OpenAI\nloss 0.70 to 1.00\nown code set"
al: worker "Anthropic\nloss 0.22 to 0.32\nown code set"
row
oe: shared "floor E\nunknown"
ae: shared "floor E\nunknown"
ol -> oe "falls toward"
al -> ae "falls toward"
```

Run the numbers. Give two labs exactly the same progress: the removable part of their loss halves. Only the floors differ.

<div data-lab="py" data-src="/labs/pretraining-loss/loss_lab.py" data-args="index" data-presets="index|cap|all"></div>

```
Both labs make the same progress: the removable part of the loss halves.

lab  baseline L0  floor E  removable R0  after (R0/2)  index (L0 = 100)
 A   1.00         0.80     0.20          0.900         90.00
 B   0.32         0.10     0.22          0.210         65.62

Same progress, index 90 vs 65.6.
```

Same training gains. One line ends at 90, the other at 66.

The index drop is the removable share of the baseline loss, scaled by how much of it went. The floors in this toy are made up, and that's the point. No lab publishes its floor.

> **Insight:** An indexed loss curve measures progress *and* how much room the dataset left. You can't separate the two without the floor.

## The model that barely moved the needle

Say the units were fine. Would one number still work as a limit?

Kaplan's sharpest point uses OpenAI's own models[^kaplan]:

| model | loss | capability (AECI) |
|---|---|---|
| GPT-4o | ~0.904 | 127 |
| o1 | ~0.904 | 142.5 |
| o3 | 0.902 | 149 |
| GPT-4.5 | ~0.876 | 137 |

AECI is Anthropic's version of Epoch's Capabilities Index, one score built from many benchmarks.

From GPT-4o to o3, loss moved by 0.002. Capability jumped 22 points.

That jump came from reinforcement learning after pretraining. RL teaches a model to reason through problems. It barely touches how well the model predicts the next token of code.

Now sweep a cap. "No model below this loss":

```
cap     allowed                       best allowed AECI
0.910   (none)                        -
0.903   GPT-4o, o1                    142.5
0.890   GPT-4o, o1, o3                149.0
0.870   GPT-4o, o1, o3, GPT-4.5       149.0
```

At 0.890 the cap stops GPT-4.5. It waves o3 through. o3 is the stronger model by 12 points.

Play with it. Push pretraining until the cap refuses, then push RL:

<div data-lab="pacer"></div>

The toy is made up, but the shape is the argument. Loss stops at 0.85. Capability climbs to 152.5 anyway. Twelve uncapped pretraining steps would have reached 156.3.

## A cap moves the work

Kaplan lists three problems with loss as a limit[^kaplan].

It misses gains that don't come from pretraining. That's the table above.

It can be gamed. A lab can make loss look worse through the training schedule, the objective, or how data is formatted, without making the final model weaker.

And it steers. Cap pretraining and leave RL open, and labs scale RL. Kaplan argues that could be the riskier path for alignment.

```fig title="Each measure sees more of what a model can do, and loss sees the least" alt="One row, a spectrum from narrow to broad. Pretraining loss: sees pretraining only. Capability index like ECI: sees everything training produced. Monitor evasion evals: can the model hide from its overseers. AI R&D speedup: how much AI accelerates AI research, and how much humans stay in the loop. The last three are Kaplan's proposed set."
panel sees less  →  sees more
row
l: deny "pretraining loss" body "pretraining only"
c: allow "capability index" body "all training\nECI-style"
m: allow "monitor evasion" body "can it hide\nfrom overseers"
r: allow "AI R&D speedup" body "AI building AI,\nhumans in loop?"
```

His proposal is a set: overall capability after all training, whether models can evade monitors, and how much AI is speeding up AI research[^kaplan].

Pachocki's own post lists the weak spots too. Different labs use different data, perplexity doesn't map onto tasks, and it ignores gains from chain-of-thought[^pachocki]. The disagreement is about what to do with that.

## What the curves do tell you

Read each line on its own, and they say something real.

Both are getting steeper.

METR fit OpenAI's 13 points and found loss falling roughly 4 to 10 times faster since early 2026 than in 2022 to 2025[^metr]. At that pace, the drop from GPT-3.5 to GPT-4.1, three years of work, takes under a year. Anthropic's curve bends the same way, less sharply.

Compute isn't the whole story either. Anthropic's Sam McCandlish posted the same day:

https://x.com/Sam_McCandlish/status/2128885908955160845

And the hollow circles on Anthropic's figure are internal models below everything it has released. Kaplan's caption says the lowest is its most capable internally deployed model[^kaplan].

So the slope is worth watching. The height is meaningless across labs. And the number itself was never built to see RL.

That chart from the opening isn't wrong. It just answers a question nobody can ask of it.

## Try it

The lab is one Python file with no dependencies:

```zsh
curl -O https://samadeep.github.io/labs/pretraining-loss/loss_lab.py
python3 loss_lab.py all
```

Change the floors in `index()` and watch the indexed curves swap places. Add a model to `MODELS` and see where the cap lets it through.

<details>
<summary>What this post doesn't show</summary>

- The loss and AECI numbers are as Kaplan's post gives them; several are marked "about" there, and they are kept that way.
- The floors in the index lab and the whole pacer widget are illustrative toys, not fits to any lab's data.
- The overlay chart's values (about 81 and 83) were read off the shared image, not from either lab's data.
- The chart's source line credits Anthropic's post, but the overlay itself is a third-party redraw.
- Whether RL is the riskier path is Kaplan's argument, not something tested here.

</details>

[^pachocki]: Jakub Pachocki, [Perplexity and intelligence](https://openai.com/index/perplexity-and-intelligence/), OpenAI, 2026.
[^kaplan]: Jared Kaplan, [Measuring model capabilities for pacing the frontier](https://www.anthropic.com/research/measuring-capabilities-pacing-frontier), Anthropic, 2026.
[^metr]: Ajeya Cotra, Jean-Stanislas Denain, Tom Cunningham, [Interpreting a recent acceleration in pretraining loss](https://metr.org/blog/2026-11-24-interpreting-a-recent-acceleration-in-pretraining-loss/), METR, 2026.
[^chinchilla]: Jordan Hoffmann et al., [Training Compute-Optimal Large Language Models](https://arxiv.org/abs/2203.15556), arXiv:2203.15556, 2022.
