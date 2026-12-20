---
title: "What If Heartbleed Couldn't Compile? The Road to Rattle"
description: 'How code came to prove itself: Heartbleed, Hoare logic, separation logic, seL4, Rust, and Rattle, the Rust-like language that will not build an unproved bounds check.'
standfirst: 'Heartbleed leaked up to 64 KB per request for two years because one length went unchecked. It took 77 years to get a language that refuses to build without that check.'
hook:
  stat: '1 comparison'
  caption: 'missing from Heartbleed, and required by Rattle before it will build'
date: '2026-12-19'
topic: systems
series: under-the-hood
tags: [rattle, formal-verification, heartbleed, rust]
---

<aside class="tldr">

**TL;DR** In 2014 one missing comparison let anyone read passwords out of servers' memory, and it had been in plain sight for two years. This is the story of how "does it fit?" moved from a reviewer's attention to a machine's demand, ending at Rattle, where the program won't build until the comparison is proved. The twist: the comparison was never the hard part.

</aside>

## Are you still there?

A secure connection can sit quiet for a long time. So in 2012 OpenSSL, the library behind a large share of the web's HTTPS servers, shipped a small feature called the heartbeat. Your computer sends a few bytes, and the server sends the same bytes back.

The request carries two things: the bytes, and a number saying how many there are. Send `HAT` with the number 3, and `HAT` comes back.

Now send `HAT` with the number 40. Before you scroll, guess what the server says.

<div data-lab="heartbeat"></div>

If you guessed an error, that's the sensible answer. It's not what happened. The 2012 server sent back 40 bytes: your three, then 37 bytes of whatever sat next to them in memory, and the next request got another chunk.

## Two lines of C

Here is the heart of it, from OpenSSL's `ssl/t1_lib.c`, as Matthew Green quoted it the week it broke[^green]:

```c
n2s(p, payload);           /* read the length the peer claims */
/* ... */
memcpy(bp, pl, payload);   /* copy that many bytes back */
```

Nothing between those lines asks whether `payload` bytes actually arrived. The bug went in during December 2011, shipped in OpenSSL 1.0.1 on 14 March 2012, and was fixed in 1.0.1g on 7 April 2014, after Codenomicon and Neel Mehta of Google Security found it independently[^hb]. Each request could leak 64 KB, and the US CERT alert listed what came out: private keys, user names and passwords[^cert].

```sketch w="720" h="200" title="The envelope said 40 and held 3, and the server believed the envelope" alt="A row of byte cells. Two blue header cells, labelled header,: type 1 and claimed length 40. Three green payload cells: H, A, T. Then pink cells holding the next bytes in memory: user=alice;p. A green bracket under the first five cells reads: arrived, 6 bytes. A red bracket from the payload to the end reads: copied back, 40 bytes. A handwritten note says: someone else's data."
<text class="ts" x="20" y="30">header</text><text class="ts" x="104" y="30">payload</text><text class="ts" x="200" y="30">next in memory</text>
<rect class="blu" x="20" y="42" width="36" height="44" rx="6"/><text class="tm" x="38" y="70" text-anchor="middle">1</text>
<rect class="blu" x="60" y="42" width="36" height="44" rx="6"/><text class="tm" x="78" y="70" text-anchor="middle">40</text>
<rect class="grn" x="100" y="42" width="28" height="44" rx="6"/><text class="tm" x="114" y="70" text-anchor="middle">H</text>
<rect class="grn" x="132" y="42" width="28" height="44" rx="6"/><text class="tm" x="146" y="70" text-anchor="middle">A</text>
<rect class="grn" x="164" y="42" width="28" height="44" rx="6"/><text class="tm" x="178" y="70" text-anchor="middle">T</text>
<rect class="a" x="196" y="42" width="28" height="44" rx="6"/><text class="tm" x="210" y="70" text-anchor="middle">u</text>
<rect class="a" x="228" y="42" width="28" height="44" rx="6"/><text class="tm" x="242" y="70" text-anchor="middle">s</text>
<rect class="a" x="260" y="42" width="28" height="44" rx="6"/><text class="tm" x="274" y="70" text-anchor="middle">e</text>
<rect class="a" x="292" y="42" width="28" height="44" rx="6"/><text class="tm" x="306" y="70" text-anchor="middle">r</text>
<rect class="a" x="324" y="42" width="28" height="44" rx="6"/><text class="tm" x="338" y="70" text-anchor="middle">=</text>
<rect class="a" x="356" y="42" width="28" height="44" rx="6"/><text class="tm" x="370" y="70" text-anchor="middle">a</text>
<rect class="a" x="388" y="42" width="28" height="44" rx="6"/><text class="tm" x="402" y="70" text-anchor="middle">l</text>
<rect class="a" x="420" y="42" width="28" height="44" rx="6"/><text class="tm" x="434" y="70" text-anchor="middle">i</text>
<rect class="a" x="452" y="42" width="28" height="44" rx="6"/><text class="tm" x="466" y="70" text-anchor="middle">c</text>
<rect class="a" x="484" y="42" width="28" height="44" rx="6"/><text class="tm" x="498" y="70" text-anchor="middle">e</text>
<rect class="a" x="516" y="42" width="28" height="44" rx="6"/><text class="tm" x="530" y="70" text-anchor="middle">;</text>
<rect class="a" x="548" y="42" width="28" height="44" rx="6"/><text class="tm" x="562" y="70" text-anchor="middle">p</text>
<text class="ts" x="600" y="70">...</text>
<path class="ln" d="M20 98 v8 h172 v-8"/><text class="t" x="106" y="126" text-anchor="middle">arrived: 6 bytes</text>
<path class="la" d="M100 144 v8 h560 v-8"/><text class="t" x="380" y="174" text-anchor="middle">copied back: 40 bytes, from where HAT starts</text>
<text class="hand" x="430" y="28">someone else's data</text>
```

A length that comes from outside is a claim, not a fact. Somebody has to compare it with what arrived, every single time. The fix was that one comparison[^green]:

```c
if (1 + 2 + payload + 16 > s->s3->rrec.length)
    return 0; /* silently discard per RFC 6520 sec. 4 */
```

The same pattern, rebuilt in 40 lines of C for this post ([heartbeat.c](/labs/heartbleed/heartbeat.c)) and run with gcc 13.3:

```text
$ ./hb 3
claimed 3 bytes, reply: HAT
$ ./hb 40
claimed 40 bytes, reply: HATuser=alice;pass=hunter2;session=9f2c4
$ ./hb 40 fixed
claimed 40 bytes: dropped
```

So the question this whole post is about is small. Who makes sure that comparison gets written?

## Why didn't the tests catch it?

Every honest heartbeat tells the truth about its length, and tests are written by honest people. A test suite samples the inputs you thought of; an attacker sends the one you didn't.

Dijkstra said it in 1969: "Program testing can be used to show the presence of bugs, but never to show their absence!"[^ewd] Hillel Wayne went back to the original notes and found the context is subtler: Dijkstra grants that tests can show absence in narrow cases, like a function with only a few possible inputs[^wayne]. A 16-bit length next to arbitrary bytes is not a narrow case.

## The deal nobody wrote down

In June 1949, at a conference in Cambridge, Alan Turing showed how to check a program by writing claims at points in it and verifying each one[^turing]. Twenty years later Tony Hoare made that a logic, written `P {Q} R`: if `P` holds before program `Q` runs, `R` holds after[^hoare]. Read Heartbleed through Hoare's eyes and `memcpy` has a `P` that nobody wrote down.

```fig title="Heartbleed is a call that never paid its precondition" alt="Three boxes left to right joined by arrows. P, highlighted: payload is at most the bytes that arrived. Then Q: memcpy of payload bytes. Then R: the reply is exactly what was sent. A note under P says that in 2012 nobody checked it."
panel Hoare's P {Q} R, applied to the heartbeat
row
p: ask "P\npayload ≤ bytes arrived\n2012: never checked" accent
q: box "Q\nmemcpy(bp, pl, payload)"
r: box "R\nreply = what was sent"
p -> q
q -> r
```

A precondition is a bill sent to the caller. Every idea in the rest of this story is a different answer to who checks the bill was paid.

## Three ways to ask "does it fit?"

```fig title="Left to right, you find out later, then never, then in production, then before the program exists" alt="Four boxes in one row ordered by when a bad length is caught. Code review: by eye, missed for two years. Tests: only the lengths someone tried. Run-time check: compare on every call and stop, a crash instead of a leak. Proof at build time, highlighted: no proof that it fits, no program."
panel caught later  →  caught sooner
row
rv: deny "code review\nmissed for 2 years"
ts: deny "tests\nhonest lengths only"
rt: ask "run-time check\na crash, not a leak"
pf: allow "proof at build time\nno proof, no program" accent
rv -> ts
ts -> rt
rt -> pf
```

The third answer is old. In 1986 Bertrand Meyer's Eiffel let you write `require` and `ensure` on a routine, and by default its compiler checks the preconditions while the program runs[^eiffel]. Rust's slices do the same, so here's the heartbeat in Rust with a slice instead of `memcpy` ([hb.rs](/labs/heartbleed/hb.rs)), run with rustc 1.97:

```text
$ ./hbrs 3
claimed 3 bytes, reply: HAT
$ ./hbrs 40
thread 'main' (495) panicked at hb.rs:3:11:
range end index 43 out of range for slice of length 6
```

A crash is a much better day than a leak. But the bad request still reaches production and takes the server down, and every honest heartbeat pays for the comparison. The fourth answer is what people wanted, so why didn't they just do that?

## Why not just prove everything?

Pointers were hard to talk about. Hoare's logic handles variables well, but in C two pointers can reach the same bytes, so a proof had to say what didn't change through every other pointer. In 2002 John Reynolds added a "separating conjunction", written `⋆`, which "asserts that its sub-formulas hold for disjoint parts of the heap"[^reynolds]: this record, and separately that other user's data, so one write can't touch the other.

Somebody had to check the compiler too. In 2009 Xavier Leroy's CompCert came with a Coq proof that "the generated machine code behaves as prescribed by the semantics of the source program"[^compcert]. Two years later a Utah team's random program generator, Csmith, found 79 bugs in GCC and 202 in LLVM; the CompCert bugs it found were all in the unverified front end, and they called the in-development CompCert "the only compiler we have tested" for which "Csmith cannot find wrong-code errors"[^csmith].

And proofs were enormous. The seL4 team verified an operating-system kernel the same year: 8,700 lines of C, 200,000 lines of proof, about 25 person-years in all[^sel4].

```chart title="A proof outweighs the code it covers, about 23 times in seL4 and 16 times in Rattle's Vec" sub="lines of proof per line of code" note="seL4: 200,000 proof lines for 8,700 lines of C. Rattle vec example: 2,021 lines of specs and proofs for 125 lines of code, counted at commit 3237c14." alt="Two bars. seL4 kernel: 23 lines of proof per line of code. Rattle vec example: 16 lines of proof per line of code."
bar
unit ×
accent "seL4 kernel"
"seL4 kernel" 23
"Rattle vec example" 16
```

Once a machine checks a proof, you can trust it without reading it. Writing it stayed expensive, so proofs stayed in kernels and compilers, and OpenSSL got code review.

## Rust got halfway

Rust's borrow checker proves memory safety for ordinary code with no proof from you, which is why the Rust heartbeat crashed instead of leaking. But `unsafe` is back to a promise: `get_unchecked`'s docs say an out-of-bounds index "is *undefined behavior* even if the resulting pointer is not used"[^unchecked]. RustBelt then gave "the first formal (and machine-checked) safety proof" for a realistic subset of Rust, unsafe libraries included[^rustbelt], and Verus let Rust functions carry `requires` that are checked at every call[^verus].

What nobody had was all of it in one toolchain, for everyday code, down to the machine.

## The build asks the question

Rattle, which Anthropic released this month, is a Rust-like language whose proofs reach "all the way down to their executable's bytes"[^rattle]. Here's its vector's accessor. It reads memory without a single comparison:

```rust
#[total]
pub fn at(&self, index: usize) -> &T
    requires { index < length self.now }
    ensures { specs.IsAt self.now index result.now }
{
    unsafe { &*self.buffer.as_ptr().add(index) }
}
```

That `requires` is Fig. 2's `P`, written on the function, and the guide says "each verified caller must prove" it while "nothing checks it at run time"[^guide]. Here's a caller from the repo's test app, then the whole of its payment, from `app/proofs/Nodes.antt`:

```rust
while index < self.children.len() {
    total += self.children.at(index).sum();
    index += 1;
}
```

```text
at-requires = λ known. subst (λ n. known.loop-index.index < n)
                known.len.ensures.value known.loop-index-test.is;
```

```fig title="The loop's own test pays the bill" alt="Two fact boxes on top. Left: the loop test, index is less than r. Right: len's ensures, r equals the length of children. Both arrows meet, labelled subst, at a highlighted box: index is less than the length of children, which is exactly at's requires."
panel One line of proof for every call to at
row
t: box "loop test\nindex < r"
l: box "len() ensures\nr ≡ length children"
row
g: allow "index < length children\n= at's requires, paid" span 2 accent
t -> g "subst"
l -> g
```

**In Rattle the comparison doesn't disappear: it becomes evidence.** The `while` test both stops the loop and proves every access inside it.

Now replay 2012. In Rattle, `&record[3..3 + payload]` leaves a goal, since the guide lists "the range is in bounds" as the obligation for `&a[i..j]`[^guide]. The `payload` came off the wire, so nothing proves it fits until someone writes the 2014 `if`, and until then the build fails.

The `unsafe` inside `at` isn't a promise either. Rattle verifies `unsafe` blocks "along with everything else"[^rattle], and its `Vec` describes its own memory with Reynolds' star from 2002:

```text
values_at T buffer models
⋆ rooms_at T (element T buffer len) (capacity - len)
⋆ allocation T buffer capacity
```

A verified backend, CompCert's idea applied to your program, then carries those proofs down to the x86 bytes.

## So who writes the proofs?

The comparison was never the hard part; the proof was, and Fig. 4 says Rattle hasn't escaped that. Its 125-line vector carries 1,939 lines of proof, 54 of them just for `at`.

What changed is who writes them. Rattle's README tells you to give an AI model its two skills[^rattle], and the skill reads like a coach: "Open goals are normal", "expect twenty runs or more", and "Never get a pass by weakening a contract". The threat model states the bet: you can "trust a program without reading its proofs, even if their author is careless or looking for a shortcut"[^threat].

AI agents also attacked the toolchain. In December 2026 they read nearly all of Rattle's tree and found dozens of front-end bugs and ways for contracts to mislead, but no false verdict about the compiler's intermediate form and no miscompilation in a proved build's backend[^details]. When one machine writes the proof and another checks it, your job moves to the part only you can do: reading the contract and asking whether it says what you meant.

## What a proof can't save you from

Hillel Wayne has the precise version: "You do not prove something's correct. You prove conformance to specification."[^wayne] If a heartbeat contract forgot to say the reply comes from the request, the proof would happily cover the wrong thing, and Rattle's threat model lists misleading contracts as a known hole[^threat].

```fig title="The proved middle sits between a trusted front end and a tested model of the machine" alt="Six boxes stacked top to bottom. Your source. Front end, source to MIR: trusted, not proved. MIR plus your contracts: proved by AnTT, highlighted. Verified backends, MIR to x86 bytes: proved. Model of x86 and Linux: tested, not proved. Real CPU and kernel: assumed bug free."
panel What Rattle proves, and what it trusts
row
src: box "your source"
row
fe: ask "front end: source → MIR\ntrusted, not proved"
row
mir: allow "MIR + your contracts\nproved by AnTT" accent
row
be: allow "backends: MIR → x86 bytes\nproved"
row
mdl: ask "x86 + Linux model\ntested, not proved"
row
cpu: box "real CPU and kernel\nassumed bug free"
src -> fe
fe -> mir
mir -> be
be -> mdl
mdl -> cpu
```

A verified program can still die of a stack overflow, and nothing is claimed about timing. Rattle is also a research preview: not security audited, not maintained, with known holes, and its authors ask that nobody use it in production[^rattle].

## Still there?

Go back to the simulator and press greedy. In 2012 the server answered with someone's password; after the fix it stayed silent; in Rust it fell over. In Rattle there's no server to answer, because the program was never allowed to exist without the comparison.

## Try it

The two heartbeat programs are in [/labs/heartbleed/](/labs/heartbleed/heartbeat.c). On your own machine:

```zsh
gcc -O0 -o hb heartbeat.c && ./hb 3 && ./hb 40 && ./hb 40 fixed
rustc -O -o hbrs hb.rs && ./hbrs 3 && ./hbrs 40
```

To see Rattle's side, clone [anthropics/rattle](https://github.com/anthropics/rattle), open `rattle/tests/programs/vec/app/proofs/Nodes.antt` and search for `at-requires`.

<details>
<summary>Limits</summary>

- The C and Rust programs copy Heartbleed's pattern; they are not OpenSSL. The real record also had padding, which the fix's `1 + 2 + ... + 16` accounts for. Outputs above are pasted from real runs (gcc 13.3, rustc 1.97, Linux).
- Rattle was not run: building it takes four to six hours and 32 GiB of memory[^rattle], the machine used had 15 GiB, and there are no prebuilt releases. The heartbeat-in-Rattle paragraph is an inference from the guide's rules, not compiled code. Rattle and AnTT lines are copied from commit 3237c14; line counts are `wc -l` on that checkout.
- heartbleed.com dates the bug to December 2011; a 31 December commit date appears only in a reader comment, so it isn't used.

</details>

[^green]: Matthew Green, [Attack of the week: OpenSSL Heartbleed](https://blog.cryptographyengineering.com/2014/04/08/attack-of-the-week-openssl-heartbleed/), A Few Thoughts on Cryptographic Engineering, 2014.
[^hb]: Codenomicon, [The Heartbleed Bug](https://heartbleed.com/), heartbleed.com, 2014.
[^cert]: US-CERT, [OpenSSL 'Heartbleed' vulnerability (CVE-2014-0160)](https://us-cert.cisa.gov/ncas/alerts/TA14-098A), alert TA14-098A, 2014.
[^ewd]: Edsger W. Dijkstra, [Notes on Structured Programming (EWD249)](https://www.cs.utexas.edu/~EWD/transcriptions/EWD02xx/EWD249/EWD249.html), 1969.
[^wayne]: Hillel Wayne, [Testing can show the presence of bugs but not the absence](https://buttondown.com/hillelwayne/archive/testing-can-show-the-presence-of-bugs-but-not-the), Computer Things.
[^turing]: Toccata, [Proof from Turing's Checking a Large Routine (1949)](https://toccata.lri.fr/gallery/checking_a_large_routine.en.html), Why3 gallery; and [a Radboud University note on the paper](https://www.cs.ru.nl/~freek/pilot/janb.pdf).
[^hoare]: C. A. R. Hoare, An axiomatic basis for computer programming, Communications of the ACM 12(10), 1969; [a review describing the notation](https://research.cs.queensu.ca/home/cordy/cisc860/Biblio/drb/GS/hoare69.pdf).
[^eiffel]: Eiffel Software, [Building bug-free O-O software: an introduction to Design by Contract](https://archive.eiffel.com/doc/manuals/technology/contract/).
[^reynolds]: John C. Reynolds, [Separation Logic: A Logic for Shared Mutable Data Structures](https://lics.siglog.org/2002/Reynolds-ALogicforSharedMuta.html), LICS 2002.
[^compcert]: Xavier Leroy, [Formal verification of a realistic compiler](https://cacm.acm.org/magazines/2009/7/32099-formal-verification-of-a-realistic-compiler/fulltext), Communications of the ACM, 2009.
[^csmith]: Xuejun Yang, Yang Chen, Eric Eide and John Regehr, [Finding and Understanding Bugs in C Compilers](https://www-old.cs.utah.edu/~regehr/papers/pldi11-preprint.pdf), PLDI 2011.
[^sel4]: Trustworthy Systems, [seL4 by the numbers](https://trustworthy.systems/projects/OLD/l4.verified/numbers).
[^unchecked]: The Rust Project, [SliceIndex::get_unchecked](https://doc.rust-lang.org/core/slice/trait.SliceIndex.html), Rust core library docs.
[^rustbelt]: Ralf Jung et al., [RustBelt: Securing the Foundations of the Rust Programming Language](https://plv.mpi-sws.org/rustbelt/popl18/), POPL 2018.
[^verus]: Verus, [Preconditions (requires clauses)](https://verus-lang.github.io/verus/guide/requires_ensures.html), Verus guide.
[^rattle]: Anthropic, [Rattle](https://github.com/anthropics/rattle) and [rattle/README.md](https://github.com/anthropics/rattle/blob/3237c1496bb7566637d2bacf51c67d8c984d4e56/rattle/README.md), GitHub, 2026.
[^guide]: Anthropic, [A guide to Rattle](https://github.com/anthropics/rattle/blob/3237c1496bb7566637d2bacf51c67d8c984d4e56/rattle/docs/GUIDE.md), GitHub, 2026.
[^threat]: Anthropic, [Rattle threat model](https://github.com/anthropics/rattle/blob/3237c1496bb7566637d2bacf51c67d8c984d4e56/rattle/docs/THREAT_MODEL.md), GitHub, 2026.
[^details]: Anthropic, [Rattle threat model details](https://github.com/anthropics/rattle/blob/3237c1496bb7566637d2bacf51c67d8c984d4e56/rattle/docs/THREAT_MODEL_DETAILS.md), GitHub, 2026.
