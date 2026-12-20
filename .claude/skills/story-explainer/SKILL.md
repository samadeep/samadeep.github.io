---
name: story-explainer
description: Turn a technical topic into a post people want to read, by threading one true, checkable story through the explanation. Use with write-blog-post when a draft reads like a survey or a timeline instead of a story. Distilled from Terence Tao, Scott Aaronson, Matthew Green, Chris Olah and Hillel Wayne.
---

# Story-led technical writing

A survey lists what happened. A story makes the reader need the next paragraph. The difference is one question the reader cares about, asked early and answered late, with a true story carrying it.

```
true story (the hook)  ->  the question it raises  ->  reader guesses  ->  ideas arrive as answers  ->  back to the story
```

## What the masters do (and where it was seen)

| Writer, piece | Move | How to use it |
|---|---|---|
| Scott Aaronson, "Who Can Name the Bigger Number?" | Opens on a tiny joke about a contest, then makes the contest the spine of the whole essay; ends by returning to it | Pick one concrete game, bug or scene and keep scoring every idea against it |
| Terence Tao, "The blue-eyed islanders puzzle" | States the story in full, then asks the reader to think before reading on, and keeps the question separate from the answer | Put a "before you read on, what happens?" pause right after the hook |
| Terence Tao, advice on writing | Motivate first; make your past self the audience; write a rapid prototype; give the right amount of detail; Gowers' "examples first" | Write for the version of yourself who didn't know this yet; example before definition |
| Matthew Green, "Attack of the week: OpenSSL Heartbleed" | Anecdotal hook with a withheld answer ("I'll let you take a guess"); bold reader questions as section breaks; quotes the real code, then explains it in plain words | Use the reader's likely questions as headings; quote real code or text before explaining |
| Chris Olah, "Understanding LSTM Networks" | Opens on a human experience, not the topic; pictures and a notation key before equations; "Don't worry about the details" to lower the reader's anxiety | Give the picture and the key first, formalism later, and tell the reader what they can skip |
| Hillel Wayne, on Dijkstra's testing quote | Goes back to the original source of a famous line and reports its real context; separates claims from evidence | Check every famous quote at its source; say exactly what a method proves ("conformance to specification") |

## The recipe

1. **Find the true story.** An incident, an experiment, a historical moment or the author's own moment (only with his words). It must be checkable: dates, numbers and code from primary sources. A story you can't verify is cut.
2. **Extract the one question** the story raises and the post answers ("could a compiler have refused this?"). Write it down. Every section must move this question forward.
3. **Open in the scene**, two to four sentences, with a concrete detail. No definitions, no roadmap.
4. **Pause for a guess** (Tao). Ask the reader what happens next. A simulator is the best version of this pause.
5. **Let ideas arrive as answers.** Each concept (a notation, a tool, a historical step) enters only when the story needs it, as the answer to "so why didn't that stop it?". Chronology is a backbone, not the plot: skip eras that don't answer the question.
6. **Show the real artifact, then translate** (Green). Real code, real output, real quote, then one plain sentence.
7. **Picture before formalism** (Olah). Diagram plus notation key first; tell the reader what to ignore.
8. **Keep a scoreboard** (Aaronson). Return to the story's concrete case in every section: "what would this have done to the bad request?"
9. **Twist near the end.** The thing everyone thinks is the hard part usually isn't; say what the real cost or limit was.
10. **Honest limits** (Wayne). Say precisely what the method guarantees and what it doesn't, in a sentence a skeptic would accept.
11. **Close the loop.** End back in the opening scene, now seen differently, and give the reader one thing to try.

## Checks before publishing

- Can you say the story's question in one sentence, and does every heading serve it?
- Does the first screen have a scene, not a summary?
- Is there a moment where the reader is asked to guess?
- Is every era, tool or term there because the story needed it? If one isn't, cut it or fold it into a `<details>`.
- Does each section touch the story's concrete case at least once?
- Is every date, number, quote and code line checked at a primary source, and every famous quote checked in context?
- Does the ending return to the opening scene?
- Is any "I" line confirmed by Samadeep? (write-blog-post's testimony rule still applies.)

## Pairs with

- In this repo, CLAUDE.md wins on site conventions (length, devices, figures, PR workflow); this skill shapes the narrative. Outside it, the `write-blog-post` skill does the same job.
