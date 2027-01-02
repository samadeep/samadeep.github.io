---
title: 'This Code Was Proved Correct. So Who Crashed It?'
description: 'Can you prove Java and Python code is correct? What a proof misses, shown on binary search with KeY and JBMC, and what to ask an AI agent for instead.'
standfirst: "A famous binary search was proved correct. The one inside Java had the same flaw, and it crashed. Here's the proof run again, and the array that breaks it: 1,073,741,825 items."
hook:
  stat: 'Proved'
  caption: 'and it crashes at 1,073,741,825 items'
date: '2026-12-31'
topic: systems
series: under-the-hood
tags: [formal-verification, java, python, ai-agents]
---

You're reviewing a binary search that is about to ship inside Java. If you say yes, everybody gets it. What would you want to see first?

<div data-lab="proved"></div>

Three of those four checks say yes, and then it crashes. The verdicts are real, and so is the crash.

Somebody got this wrong. Who?

## The proof was famous

Joshua Bloch remembers the first algorithms lecture at Carnegie Mellon. Jon Bentley asked the new PhD students to write a binary search, then took one apart in front of the class. "Of course it was broken," Bloch wrote later, "as were most of our implementations"[^bloch].

Bentley's cure was in the book *Programming Pearls*: don't just write the search, prove it, and then test it too. The proof rests on one promise, and every step of the loop has to keep it.

```loop scene="search" title="The promise: if 40 is here, it is in the part that's left" alt="An animation. Eight sorted numbers: 3, 8, 12, 19, 24, 31, 40, 57. The search looks for 40. It looks at 19, rules out the left half, looks at 31, rules out two more, and finds 40 on the third look. A teal bracket under the row always marks the part where 40 could still be."
```

Bloch went on to write the binary search that shipped in Java. In 2006 a bug report reached Sun. The search had broken somebody's program "after lying in wait for nine years or so", and the version in the book, the proved one, had the same bug.

## Is the proof wrong?

It's easy to check now. KeY is a free tool that proves Java methods. You write the rules above the method, and it tries to show that no input can break them.

```java
/*@ requires (\forall int x, y; 0 <= x && x < y && y < a.length; a[x] <= a[y]);
  @ ensures \result >= 0 ==> \result < a.length && a[\result] == key;
  @ ensures \result < 0 ==> (\forall int x; 0 <= x && x < a.length; a[x] != key);
  @*/
public static int binarySearch(int[] a, int key)
```

In words: give me a sorted array. If I say where the item is, it's there. If I say it's missing, it's missing.

After about 40 seconds KeY prints `Proved`. For every array, of every length, with every key.

So here is the same code on a real machine, looking for the last item of bigger and bigger arrays.

```text
n=1000000000  found at 999999999
n=1073741824  found at 1073741823
n=1073741825  ArrayIndexOutOfBoundsException: Index -1073741824
```

A billion items is fine. 1,073,741,824 is fine. One more, and it asks for item minus one billion.

## The line that did it

```java
int mid = (low + high) / 2;
```

An `int` in Java stops at 2,147,483,647. Near the end of a big array, `low` and `high` are both over a billion, and their sum doesn't fit. Java doesn't complain, it just carries on counting from the other end.

```loop scene="wrap" title="One item too many, and the sum comes back in at the other end" alt="An animation. A ruler runs from minus 2,147,483,648 to 2,147,483,647. As the array grows to 1,073,741,824 items, a teal dot marking low plus high moves right until it just fits. With one more item the dot leaves on the right, returns in red at the far left, and half of it is minus 1,073,741,824, where there is no item."
```

Now the odd part: KeY knows about this. Its default setting treats whole numbers the way school does, with no largest one, and its own rule file marks that default as unsound for Java[^key]. Change the setting to Java's numbers and run it again: `Not proved`.

Change the line to `low + ((high - low) / 2)`, as Bloch suggested, and it's `Proved` again, this time for the machine you have.

```loop scene="worlds" title="Same code, same rules, two kinds of number, two verdicts" alt="An animation with two lanes. Both run the same search on arrays of 10, 1,000, 1 million, 1,073,741,824 and 1,073,741,825 items. In the school numbers lane the line has no end and every dot is teal: Proved. In the Java lane a wall marks where ints end, and the last dot lands past it in red: Not proved."
```

**The proof was right. It was about a computer that doesn't exist.**

Python is closer to that computer, because its whole numbers never run out. The same line works there on a range of a trillion items.

## The day the proof won

It's tempting to stop here and say proofs are no use. Then there's TimSort, the sort behind Java, Android and Python.

Stijn de Gouw and colleagues tried to prove Java's version with this same tool, and couldn't. One promise in the code wouldn't go through, so they built an array to attack exactly that promise. The sort crashed[^timsort].

An earlier repair of the same bug had been wrong[^cwi]. What showed it, in February 2015, was a proof getting stuck.

## Now the proof comes with the code

Proving the repaired TimSort took more than two million small steps, thousands of them by hand. Today you can ask an agent for a function and a proof of it, and get both.

So try something. Here's a new binary search, and it's much faster:

```java
return -1;
```

Give KeY the rules from before, minus the last one. It says `Proved`, with Java's own numbers.

If I say where the item is, it's there. And this one never says where.

```loop scene="empty" title="Leave out one rule, and a search that never finds anything is proved" alt="An animation. The whole search is the line return minus 1. Asked for 40, 19 and 7 it always says no. The only rule, if it says where the item is then the item is there, holds, and the verdict is Proved. A second rule is added, if it says the item is missing then it is missing. 40 lights up in the array, the rule is broken, and the verdict is Not proved."
```

Put the last rule back and the trick fails. But somebody has to notice that it's gone, and that is not a rare slip. A 2026 study looked at 14,936 Java specifications that a checker had accepted, most of them written by AI models. 22.7% said nothing at all about the result[^harness].

Another study gave a coding agent 500 real bug reports from Python projects. Handed a correct specification, it solved about 95% of them instead of 85%. Asked to write its own, it gained nothing[^sweproof].

The proof is the easy half now. Deciding what to prove is the half that's left.

## Ask what changed

You usually have something better than a specification: the code from before the change.

So don't ask "is this right?". Ask "is there any input where the new version does something different?" Nobody has to write a rule, and nobody can leave one out.

```loop scene="against" title="No rules at all: the old line and the new line, on every possible input" alt="An animation. Pairs of low and high go into two boxes, the old line and the new line. For 0 and 7, 4 and 7, and one million and two million, both give the same middle. For 1,123,462,400 and 1,436,312,486 the old line gives minus 867,596,205 and the new line gives 1,279,887,443, and they are marked different."
```

JBMC, a free checker that reads Java's compiled code, took a twentieth of a second. The two lines agree for every array of up to 1,073,741,824 items. Allow one more and it prints the pair that splits them: `low` and `high` both 1,073,741,824.

That's the crash, found without building the array.

That's worth asking an agent for at the end of a refactor. Not "proved", but either "no difference" or one line you can judge: *for this input it used to say this, and now it says that*.

Here's every check from this post, by the size of array it really thought about.

```loop scene="coverage" title="Two checks stopped short, one looked past the crash, two found it" sub="Array size grows from left to right, doubling at each step. Times are from real runs." alt="A chart of six checks against array size. Random tests cover up to 1,000 items: 0 wrong. Every array up to 8 items: no failure. The proof with school numbers runs across every size, straight over the crash: Proved. The proof with Java numbers has no bar: Not proved. Comparing the old line with the new line stops at 1,073,741,825 items: differs here. Java itself runs up to the same point: crash."
```

## So who crashed it?

Nobody lied. The tests were right about small arrays. The proof was right about school numbers. The code was right for any array you could have built when the book came out.

The bug lived in the gap between them.

Bloch ended the 2006 post with a line that has aged well: "It is not sufficient merely to prove a program correct; you have to test it too."

So the next time an agent tells you its code is proved, ask it two things. Proved about which numbers? And would `return -1` have passed?

<details>
<summary>Run it yourself, and what this doesn't show</summary>

You need Java 21, KeY 3.0.0 and JBMC 5.95. The JVM test needs about 3 GB of memory free.

```zsh
git clone --depth 1 https://github.com/samadeep/samadeep.github.io
cd samadeep.github.io/public/labs/prove-java-python-code
./run.sh jvm      # the crash, on real arrays
./run.sh tests    # a million random arrays
./run.sh jbmc     # small arrays, and old against new
KEY_LIB=/path/to/key/jars ./run.sh key    # the proofs, with both kinds of number
```

- **The proof here is a rerun, not Bentley's own.** The rules and the loop promise are written for KeY. That Bentley proved and tested the version in the book is Bloch's account.
- **"Not proved" doesn't mean wrong.** It means the tool got stuck. Java today uses `(low + high) >>> 1`, which is correct, and KeY got stuck on that too without help. JBMC confirmed that line for every pair of positions.
- **The crash needs the search to walk right.** The test array is zeros with a single 1 at the end. Bloch's post puts the limit at 2^30 items. In these runs 2^30 works and 2^30 + 1 is the first to fail.
- **The `return -1` version was written by hand** to show the hole. No agent produced it for this post.
- **Old against new can't tell you which side is right,** and it only works where a checker can follow the code. JBMC checked the one line that changed, not a whole program. On Python the tools are weaker: on 30 planted edits in real library functions, CrossHair and random testing together caught 20.
- **The Java study** counted specifications from six AI models and two older tools, 14,936 in all. Its checker was set to stay quiet about overflow. The bug report study used one agent.
- **Times** are from one 4-core machine, with other checks running beside them.

</details>

[^bloch]: Joshua Bloch, [Extra, Extra: Read All About It: Nearly All Binary Searches and Mergesorts are Broken](https://research.google/blog/extra-extra-read-all-about-it-nearly-all-binary-searches-and-mergesorts-are-broken/), Google Research, 2 June 2006. The bug report is [JDK-6412541](https://bugs.openjdk.org/browse/JDK-6412541).
[^key]: The KeY project, [taclet option declarations](https://wadoon.github.io/key-tacletdoc/optionsDeclarations.html), entry `intRules`. The post uses `arithmeticSemanticsIgnoringOF` (the default) and `javaSemantics`.
[^timsort]: Stijn de Gouw and Frank de Boer, [Fixing the Sorting Algorithm for Android, Java and Python](https://ir.cwi.nl/pub/23712/23712A.pdf), ERCIM News 102, 2015.
[^cwi]: CWI, [Java Bug fixed with Formal Methods CWI](https://www.cwi.nl/en/news/java-bug-fixed-formal-methods-cwi/), 23 February 2015.
[^harness]: Md Rakib Hossain Misu et al., [Spec-Harness: Assessing and Guiding LLM-Synthesized Formal Specifications Beyond Verifiability](https://arxiv.org/abs/2604.00280), 2026, Table 2.
[^sweproof]: George Ma, Benjamin Mikek et al., [SWE-Proof: Can Language Models Resolve Real-World Issues with Machine-Checked Proofs?](https://arxiv.org/abs/2609.21190), 2026, Table 2.
