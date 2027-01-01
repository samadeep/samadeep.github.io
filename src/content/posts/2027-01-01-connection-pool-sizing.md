---
title: 'How Big Should a Database Connection Pool Be?'
description: 'Database connection pool sizing, tested: where cores * 2 + spindles came from, HikariCP at 20 vs 100 on Postgres, timeouts, many pods, PgBouncer.'
standfirst: 'A courthouse sped up its website by taking away almost half its database connections, against its own programmer''s formula. Rebuilt on one small server, the right answer was 16, then 100, then 6, and the query never changed.'
hook:
  stat: '16 → 100 → 6'
  caption: 'the best pool size for one query, as only the disk changed'
date: '2027-01-01'
topic: systems
series: system-design
tags: [postgres, connection-pool, hikaricp, pgbouncer]
---

You run the website where the public looks up court records. About 3,000 people are on it, the database server is close to full, and you need to buy time before the upgrade. There's one number you can change today: the pool holds 65 database connections.

Do you turn it up or down?

Kevin Grittner had that choice at the Wisconsin courts, and turned it down to 35[^aug2013]. Telling the story in another email, with slightly different numbers, Grittner wrote that it "improved performance significantly"[^sep2012].

Now the odd part. Grittner is also the source of the rule people quote in interviews: twice your cores, plus your disks[^jan2010]. That server had 16 cores and 40 drives, so the rule says **72**.

Its own author went the other way.

So we have two puzzles. Why would fewer connections be faster? And why did the rule's author ignore the rule?

They turn out to have the same answer.

## Why would fewer be faster?

Start with a puzzle Grittner used to post. A hundred requests arrive at the same instant, and each needs one second of your only CPU.

Do you let them all in, or one at a time? Pick one, then drag the slider to both ends.

<div data-lab="pool"></div>

All at once, the average person waits 100 seconds. One at a time, it's 50.5, and the last person waits 100 either way.

Nobody's work got faster. They just stopped slicing one CPU into a hundred pieces.

It holds on a real database too. I sent 100 identical queries at once to Postgres on two cores, and the average answer took 709 ms through a pool of 100 and 416 ms through a pool of 4. The last one finished at about the same time.

That's the first thing worth keeping: a pool doesn't create waiting or remove it. It decides *where* people wait.

In the hallway they cost nothing. Inside, they take turns on the same CPU and hold everyone else up.

By that logic the best pool is one connection per core. So why does anyone run more?

## Two clerks and an archive

Let's give the server a courthouse of its own. Two clerks stand at a counter: those are your CPU cores. Every open file on the counter is a connection.

When a clerk needs a page that isn't there, the file goes down to the archive, which is the disk, and comes back later.

Figure 1 is a real moment from one of my runs, with 20 connections and a disk that takes a millisecond per read. Start in the hallway.

```sketch w="720" h="290" title="370 people in the hallway, and the clerks have nothing to do" alt="Three places left to right. The hallway: a crowd of dots, 370 threads waiting without a connection. The counter: 20 open files, one of them being worked on, and two clerks, one busy and one idle, standing for two CPU cores. The archive: shelves standing for the disk, with 19 files down there. A handwritten note points at the idle clerk: nothing to do 68 percent of the time."
<text class="tb" x="96" y="26" text-anchor="middle">the hallway</text>
<text class="ts" x="96" y="44" text-anchor="middle">threads, no connection</text>
<circle class="c" cx="38" cy="66" r="4.6"/><circle class="c" cx="51" cy="66" r="4.6"/><circle class="c" cx="64" cy="66" r="4.6"/><circle class="c" cx="77" cy="66" r="4.6"/><circle class="c" cx="90" cy="66" r="4.6"/><circle class="c" cx="103" cy="66" r="4.6"/><circle class="c" cx="116" cy="66" r="4.6"/><circle class="c" cx="129" cy="66" r="4.6"/><circle class="c" cx="142" cy="66" r="4.6"/><circle class="c" cx="155" cy="66" r="4.6"/><circle class="c" cx="38" cy="79" r="4.6"/><circle class="c" cx="51" cy="79" r="4.6"/><circle class="c" cx="64" cy="79" r="4.6"/><circle class="c" cx="77" cy="79" r="4.6"/><circle class="c" cx="90" cy="79" r="4.6"/><circle class="c" cx="103" cy="79" r="4.6"/><circle class="c" cx="116" cy="79" r="4.6"/><circle class="c" cx="129" cy="79" r="4.6"/><circle class="c" cx="142" cy="79" r="4.6"/><circle class="c" cx="155" cy="79" r="4.6"/><circle class="c" cx="38" cy="92" r="4.6"/><circle class="c" cx="51" cy="92" r="4.6"/><circle class="c" cx="64" cy="92" r="4.6"/><circle class="c" cx="77" cy="92" r="4.6"/><circle class="c" cx="90" cy="92" r="4.6"/><circle class="c" cx="103" cy="92" r="4.6"/><circle class="c" cx="116" cy="92" r="4.6"/><circle class="c" cx="129" cy="92" r="4.6"/><circle class="c" cx="142" cy="92" r="4.6"/><circle class="c" cx="155" cy="92" r="4.6"/><circle class="c" cx="38" cy="105" r="4.6"/><circle class="c" cx="51" cy="105" r="4.6"/><circle class="c" cx="64" cy="105" r="4.6"/><circle class="c" cx="77" cy="105" r="4.6"/><circle class="c" cx="90" cy="105" r="4.6"/><circle class="c" cx="103" cy="105" r="4.6"/><circle class="c" cx="116" cy="105" r="4.6"/><circle class="c" cx="129" cy="105" r="4.6"/><circle class="c" cx="142" cy="105" r="4.6"/><circle class="c" cx="155" cy="105" r="4.6"/><circle class="c" cx="38" cy="118" r="4.6"/><circle class="c" cx="51" cy="118" r="4.6"/><circle class="c" cx="64" cy="118" r="4.6"/><circle class="c" cx="77" cy="118" r="4.6"/><circle class="c" cx="90" cy="118" r="4.6"/><circle class="c" cx="103" cy="118" r="4.6"/><circle class="c" cx="116" cy="118" r="4.6"/><circle class="c" cx="129" cy="118" r="4.6"/><circle class="c" cx="142" cy="118" r="4.6"/><circle class="c" cx="155" cy="118" r="4.6"/><circle class="c" cx="38" cy="131" r="4.6"/><circle class="c" cx="51" cy="131" r="4.6"/><circle class="c" cx="64" cy="131" r="4.6"/><circle class="c" cx="77" cy="131" r="4.6"/><circle class="c" cx="90" cy="131" r="4.6"/><circle class="c" cx="103" cy="131" r="4.6"/><circle class="c" cx="116" cy="131" r="4.6"/><circle class="c" cx="129" cy="131" r="4.6"/><circle class="c" cx="142" cy="131" r="4.6"/><circle class="c" cx="155" cy="131" r="4.6"/><circle class="c" cx="38" cy="144" r="4.6"/><circle class="c" cx="51" cy="144" r="4.6"/><circle class="c" cx="64" cy="144" r="4.6"/><circle class="c" cx="77" cy="144" r="4.6"/><circle class="c" cx="90" cy="144" r="4.6"/><circle class="c" cx="103" cy="144" r="4.6"/><circle class="c" cx="116" cy="144" r="4.6"/><circle class="c" cx="129" cy="144" r="4.6"/><circle class="c" cx="142" cy="144" r="4.6"/><circle class="c" cx="155" cy="144" r="4.6"/><circle class="c" cx="38" cy="157" r="4.6"/><circle class="c" cx="51" cy="157" r="4.6"/><circle class="c" cx="64" cy="157" r="4.6"/><circle class="c" cx="77" cy="157" r="4.6"/><circle class="c" cx="90" cy="157" r="4.6"/><circle class="c" cx="103" cy="157" r="4.6"/><circle class="c" cx="116" cy="157" r="4.6"/><circle class="c" cx="129" cy="157" r="4.6"/><circle class="c" cx="142" cy="157" r="4.6"/><circle class="c" cx="155" cy="157" r="4.6"/><circle class="c" cx="38" cy="170" r="4.6"/><circle class="c" cx="51" cy="170" r="4.6"/><circle class="c" cx="64" cy="170" r="4.6"/><circle class="c" cx="77" cy="170" r="4.6"/><circle class="c" cx="90" cy="170" r="4.6"/><circle class="c" cx="103" cy="170" r="4.6"/><circle class="c" cx="116" cy="170" r="4.6"/><circle class="c" cx="129" cy="170" r="4.6"/><circle class="c" cx="142" cy="170" r="4.6"/><circle class="c" cx="155" cy="170" r="4.6"/><circle class="c" cx="38" cy="183" r="4.6"/><circle class="c" cx="51" cy="183" r="4.6"/><circle class="c" cx="64" cy="183" r="4.6"/><circle class="c" cx="77" cy="183" r="4.6"/><circle class="c" cx="90" cy="183" r="4.6"/><circle class="c" cx="103" cy="183" r="4.6"/><circle class="c" cx="116" cy="183" r="4.6"/><circle class="c" cx="129" cy="183" r="4.6"/><circle class="c" cx="142" cy="183" r="4.6"/><circle class="c" cx="155" cy="183" r="4.6"/>
<text class="t" x="96" y="216" text-anchor="middle">370 waiting</text>
<text class="tb" x="372" y="26" text-anchor="middle">the counter</text>
<text class="ts" x="372" y="44" text-anchor="middle">20 connections, 2 cores</text>
<rect class="box" x="236" y="62" width="272" height="76" rx="8"/>
<rect class="grn" x="252" y="76" width="20" height="22" rx="3"/><rect class="pch" x="276" y="76" width="20" height="22" rx="3"/><rect class="pch" x="300" y="76" width="20" height="22" rx="3"/><rect class="pch" x="324" y="76" width="20" height="22" rx="3"/><rect class="pch" x="348" y="76" width="20" height="22" rx="3"/><rect class="pch" x="372" y="76" width="20" height="22" rx="3"/><rect class="pch" x="396" y="76" width="20" height="22" rx="3"/><rect class="pch" x="420" y="76" width="20" height="22" rx="3"/><rect class="pch" x="444" y="76" width="20" height="22" rx="3"/><rect class="pch" x="468" y="76" width="20" height="22" rx="3"/><rect class="pch" x="252" y="102" width="20" height="22" rx="3"/><rect class="pch" x="276" y="102" width="20" height="22" rx="3"/><rect class="pch" x="300" y="102" width="20" height="22" rx="3"/><rect class="pch" x="324" y="102" width="20" height="22" rx="3"/><rect class="pch" x="348" y="102" width="20" height="22" rx="3"/><rect class="pch" x="372" y="102" width="20" height="22" rx="3"/><rect class="pch" x="396" y="102" width="20" height="22" rx="3"/><rect class="pch" x="420" y="102" width="20" height="22" rx="3"/><rect class="pch" x="444" y="102" width="20" height="22" rx="3"/><rect class="pch" x="468" y="102" width="20" height="22" rx="3"/>
<circle class="grn" cx="330" cy="172" r="13"/><path class="grn" d="M308 214 C308 190 352 190 352 214 Z"/>
<circle class="e" cx="414" cy="172" r="13"/><path class="e" d="M392 214 C392 190 436 190 436 214 Z"/>
<text class="t" x="308" y="240" text-anchor="middle">1 of 20 being worked on</text>
<text class="tb" x="628" y="26" text-anchor="middle">the archive</text>
<text class="ts" x="628" y="44" text-anchor="middle">the disk</text>
<rect class="blu" x="566" y="62" width="124" height="22" rx="3"/><rect class="blu" x="566" y="89" width="124" height="22" rx="3"/><rect class="blu" x="566" y="116" width="124" height="22" rx="3"/><rect class="blu" x="566" y="143" width="124" height="22" rx="3"/><rect class="blu" x="566" y="170" width="124" height="22" rx="3"/>
<text class="t" x="628" y="216" text-anchor="middle">19 files down here</text>
<path class="ln" d="M176 100 H228" marker-end="url(#sk-ah)"/>
<path class="ln" d="M512 86 H558" marker-end="url(#sk-ah)"/>
<path class="ln" d="M558 116 H514" marker-end="url(#sk-ah)"/>
<path class="la" d="M500 262 C470 262 452 246 440 218" marker-end="url(#sk-aa)"/>
<text class="hand" x="508" y="268">nothing to do 68% of the time</text>
<!-- narrow 340 456 -->
<text class="tb" x="170" y="20" text-anchor="middle">the hallway</text>
<circle class="c" cx="48" cy="38" r="4.6"/><circle class="c" cx="61" cy="38" r="4.6"/><circle class="c" cx="74" cy="38" r="4.6"/><circle class="c" cx="87" cy="38" r="4.6"/><circle class="c" cx="100" cy="38" r="4.6"/><circle class="c" cx="113" cy="38" r="4.6"/><circle class="c" cx="126" cy="38" r="4.6"/><circle class="c" cx="139" cy="38" r="4.6"/><circle class="c" cx="152" cy="38" r="4.6"/><circle class="c" cx="165" cy="38" r="4.6"/><circle class="c" cx="178" cy="38" r="4.6"/><circle class="c" cx="191" cy="38" r="4.6"/><circle class="c" cx="204" cy="38" r="4.6"/><circle class="c" cx="217" cy="38" r="4.6"/><circle class="c" cx="230" cy="38" r="4.6"/><circle class="c" cx="243" cy="38" r="4.6"/><circle class="c" cx="256" cy="38" r="4.6"/><circle class="c" cx="269" cy="38" r="4.6"/><circle class="c" cx="282" cy="38" r="4.6"/><circle class="c" cx="295" cy="38" r="4.6"/><circle class="c" cx="48" cy="51" r="4.6"/><circle class="c" cx="61" cy="51" r="4.6"/><circle class="c" cx="74" cy="51" r="4.6"/><circle class="c" cx="87" cy="51" r="4.6"/><circle class="c" cx="100" cy="51" r="4.6"/><circle class="c" cx="113" cy="51" r="4.6"/><circle class="c" cx="126" cy="51" r="4.6"/><circle class="c" cx="139" cy="51" r="4.6"/><circle class="c" cx="152" cy="51" r="4.6"/><circle class="c" cx="165" cy="51" r="4.6"/><circle class="c" cx="178" cy="51" r="4.6"/><circle class="c" cx="191" cy="51" r="4.6"/><circle class="c" cx="204" cy="51" r="4.6"/><circle class="c" cx="217" cy="51" r="4.6"/><circle class="c" cx="230" cy="51" r="4.6"/><circle class="c" cx="243" cy="51" r="4.6"/><circle class="c" cx="256" cy="51" r="4.6"/><circle class="c" cx="269" cy="51" r="4.6"/><circle class="c" cx="282" cy="51" r="4.6"/><circle class="c" cx="295" cy="51" r="4.6"/><circle class="c" cx="48" cy="64" r="4.6"/><circle class="c" cx="61" cy="64" r="4.6"/><circle class="c" cx="74" cy="64" r="4.6"/><circle class="c" cx="87" cy="64" r="4.6"/><circle class="c" cx="100" cy="64" r="4.6"/><circle class="c" cx="113" cy="64" r="4.6"/><circle class="c" cx="126" cy="64" r="4.6"/><circle class="c" cx="139" cy="64" r="4.6"/><circle class="c" cx="152" cy="64" r="4.6"/><circle class="c" cx="165" cy="64" r="4.6"/><circle class="c" cx="178" cy="64" r="4.6"/><circle class="c" cx="191" cy="64" r="4.6"/><circle class="c" cx="204" cy="64" r="4.6"/><circle class="c" cx="217" cy="64" r="4.6"/><circle class="c" cx="230" cy="64" r="4.6"/><circle class="c" cx="243" cy="64" r="4.6"/><circle class="c" cx="256" cy="64" r="4.6"/><circle class="c" cx="269" cy="64" r="4.6"/><circle class="c" cx="282" cy="64" r="4.6"/><circle class="c" cx="295" cy="64" r="4.6"/><circle class="c" cx="48" cy="77" r="4.6"/><circle class="c" cx="61" cy="77" r="4.6"/><circle class="c" cx="74" cy="77" r="4.6"/><circle class="c" cx="87" cy="77" r="4.6"/><circle class="c" cx="100" cy="77" r="4.6"/><circle class="c" cx="113" cy="77" r="4.6"/><circle class="c" cx="126" cy="77" r="4.6"/><circle class="c" cx="139" cy="77" r="4.6"/><circle class="c" cx="152" cy="77" r="4.6"/><circle class="c" cx="165" cy="77" r="4.6"/><circle class="c" cx="178" cy="77" r="4.6"/><circle class="c" cx="191" cy="77" r="4.6"/><circle class="c" cx="204" cy="77" r="4.6"/><circle class="c" cx="217" cy="77" r="4.6"/><circle class="c" cx="230" cy="77" r="4.6"/><circle class="c" cx="243" cy="77" r="4.6"/><circle class="c" cx="256" cy="77" r="4.6"/><circle class="c" cx="269" cy="77" r="4.6"/><circle class="c" cx="282" cy="77" r="4.6"/><circle class="c" cx="295" cy="77" r="4.6"/><circle class="c" cx="48" cy="90" r="4.6"/><circle class="c" cx="61" cy="90" r="4.6"/><circle class="c" cx="74" cy="90" r="4.6"/><circle class="c" cx="87" cy="90" r="4.6"/><circle class="c" cx="100" cy="90" r="4.6"/><circle class="c" cx="113" cy="90" r="4.6"/><circle class="c" cx="126" cy="90" r="4.6"/><circle class="c" cx="139" cy="90" r="4.6"/><circle class="c" cx="152" cy="90" r="4.6"/><circle class="c" cx="165" cy="90" r="4.6"/><circle class="c" cx="178" cy="90" r="4.6"/><circle class="c" cx="191" cy="90" r="4.6"/><circle class="c" cx="204" cy="90" r="4.6"/><circle class="c" cx="217" cy="90" r="4.6"/><circle class="c" cx="230" cy="90" r="4.6"/><circle class="c" cx="243" cy="90" r="4.6"/><circle class="c" cx="256" cy="90" r="4.6"/><circle class="c" cx="269" cy="90" r="4.6"/><circle class="c" cx="282" cy="90" r="4.6"/><circle class="c" cx="295" cy="90" r="4.6"/>
<text class="t" x="170" y="112" text-anchor="middle">370 threads waiting, no connection</text>
<path class="ln" d="M170 120 V138" marker-end="url(#sk-ah)"/>
<text class="tm" x="170" y="160" text-anchor="middle">the counter: 20 connections, 2 cores</text>
<rect class="box" x="34" y="170" width="272" height="76" rx="8"/>
<rect class="grn" x="50" y="184" width="20" height="22" rx="3"/><rect class="pch" x="74" y="184" width="20" height="22" rx="3"/><rect class="pch" x="98" y="184" width="20" height="22" rx="3"/><rect class="pch" x="122" y="184" width="20" height="22" rx="3"/><rect class="pch" x="146" y="184" width="20" height="22" rx="3"/><rect class="pch" x="170" y="184" width="20" height="22" rx="3"/><rect class="pch" x="194" y="184" width="20" height="22" rx="3"/><rect class="pch" x="218" y="184" width="20" height="22" rx="3"/><rect class="pch" x="242" y="184" width="20" height="22" rx="3"/><rect class="pch" x="266" y="184" width="20" height="22" rx="3"/><rect class="pch" x="50" y="210" width="20" height="22" rx="3"/><rect class="pch" x="74" y="210" width="20" height="22" rx="3"/><rect class="pch" x="98" y="210" width="20" height="22" rx="3"/><rect class="pch" x="122" y="210" width="20" height="22" rx="3"/><rect class="pch" x="146" y="210" width="20" height="22" rx="3"/><rect class="pch" x="170" y="210" width="20" height="22" rx="3"/><rect class="pch" x="194" y="210" width="20" height="22" rx="3"/><rect class="pch" x="218" y="210" width="20" height="22" rx="3"/><rect class="pch" x="242" y="210" width="20" height="22" rx="3"/><rect class="pch" x="266" y="210" width="20" height="22" rx="3"/>
<circle class="grn" cx="70" cy="274" r="13"/><path class="grn" d="M48 316 C48 292 92 292 92 316 Z"/>
<circle class="e" cx="130" cy="274" r="13"/><path class="e" d="M108 316 C108 292 152 292 152 316 Z"/>
<text class="t" x="24" y="336">1 of 20 being worked on</text>
<path class="la" d="M206 292 C190 288 176 286 158 288" marker-end="url(#sk-aa)"/>
<text class="hand" x="210" y="290">nothing to do</text>
<text class="hand" x="210" y="311">68% of the time</text>
<path class="ln" d="M150 348 V368" marker-end="url(#sk-ah)"/>
<path class="ln" d="M190 368 V348" marker-end="url(#sk-ah)"/>
<rect class="blu" x="34" y="376" width="134" height="20" rx="3"/><rect class="blu" x="172" y="376" width="134" height="20" rx="3"/><rect class="blu" x="34" y="400" width="134" height="20" rx="3"/><rect class="blu" x="172" y="400" width="134" height="20" rx="3"/>
<text class="t" x="170" y="444" text-anchor="middle">the archive (disk): 19 files here</text>
```

Look at the counter. There's a crowd in the hallway and two clerks with almost nothing to do, because 19 of the 20 files are downstairs. A file in the archive takes up a slot but no clerk.

This pool is far too small, and the CPU graph would tell you the database is bored.

I raised that pool to 100. It went from 431 queries a second to 1,383, with the clerks busy all the time. So whether one more connection helps comes down to one thing.

**Don't ask how many connections the database can take. Ask what the next one would be doing: waiting on something the others aren't, or waiting for a clerk.**

## Your turn on the knob

Here is one query on the same two cores, over four kinds of storage. The formula says 5: twice two cores, plus one disk.

Every number behind this was measured, and a size stays hidden until you run it. Try to find the best pool for each disk in as few runs as you can.

<div data-lab="knob"></div>

If you hunted them all down, you found 16, then 100, then 6, then a shrug. Figure 2 shows why, by drawing what one query does with its life.

```sketch w="720" h="236" title="The same query, drawn to scale: the disk decides how much of its life is waiting" alt="Three horizontal bars on one time scale. In memory: 0.75 ms on a core and no waiting. Fast disk: 0.8 ms on a core, then 1.1 ms waiting for the disk. Slow disk: a sliver of 1.5 ms on a core, then 45 ms of waiting. A handwritten note points at the slow bar: a core can look after 30 of these."
<rect class="grn" x="150" y="16" width="18" height="14" rx="2"/>
<text class="ts" x="176" y="28">on a core</text>
<rect class="blu" x="262" y="16" width="18" height="14" rx="2"/>
<text class="ts" x="288" y="28">waiting for the disk</text>
<text class="t" x="20" y="67">in memory</text><rect class="grn" x="150" y="50" width="8.6" height="26" rx="2"/><text class="t" x="168.55" y="67">0.75 ms, all of it work</text>
<text class="t" x="20" y="113">fast disk</text><rect class="grn" x="150" y="96" width="9.1" height="26" rx="2"/><rect class="blu" x="160.1" y="96" width="12.5" height="26" rx="2"/><text class="t" x="181.66" y="113">0.8 ms work, 1.1 ms wait</text>
<text class="t" x="20" y="159">slow disk</text><rect class="grn" x="150" y="142" width="16.5" height="26" rx="2"/><rect class="blu" x="167.5" y="142" width="513.0" height="26" rx="2"/><text class="t" x="423.03" y="159" text-anchor="middle">1.5 ms work, then 45 ms of waiting</text>
<path class="la" d="M300 214 C230 218 184 206 164 176" marker-end="url(#sk-aa)"/>
<text class="hand" x="306" y="222">a core can look after 30 of these</text>
<!-- narrow 340 250 -->
<rect class="grn" x="12" y="8" width="18" height="14" rx="2"/>
<text class="ts" x="38" y="20">on a core</text>
<rect class="blu" x="128" y="8" width="18" height="14" rx="2"/>
<text class="ts" x="154" y="20">waiting for the disk</text>
<text class="t" x="12" y="52">in memory: 0.75 ms work</text><rect class="grn" x="12" y="61" width="5.0" height="24" rx="2"/>
<text class="t" x="12" y="108">fast disk: 0.8 ms work, 1.1 wait</text><rect class="grn" x="12" y="117" width="5.4" height="24" rx="2"/><rect class="blu" x="18.4" y="117" width="7.4" height="24" rx="2"/>
<text class="t" x="12" y="164">slow disk: 1.5 ms work, 45 wait</text><rect class="grn" x="12" y="173" width="9.7" height="24" rx="2"/><rect class="blu" x="22.7" y="173" width="301.5" height="24" rx="2"/>
<path class="la" d="M56 232 C36 232 24 222 18 206" marker-end="url(#sk-aa)"/>
<text class="hand" x="62" y="238">a core can look after 30 of these</text>
```

In memory, a file never leaves the counter, so two clerks need little more than two files. On the slow disk it's downstairs for 45 ms out of every 46.5, so one clerk can look after about 30 of them.

The third disk is just as slow, but it hands out only 3,000 reads a second, the way cloud volumes do[^gp3]. Six connections use all of those up. The seventh joins a queue at the archive door.

This is also where "cores × 2" comes from. It's the answer when a query waits exactly as long as it works. That's a fine guess about a server in 2010, and a guess about yours.

## Forty drives, worth about three

Now the second puzzle. Put the pool that tested best, 35, into the rule and solve for the disks:

```text
35 = 2 × 16 cores + disks
disks = 3
```

Forty drives counted as three. The full name of that term is `effective_spindle_count`, and the server was "heavily cached"[^sep2012]: most files were already on the counter, so few connections were ever waiting on a drive. Count the six extra connections that handled replication, and it's still only nine.

So the author hadn't ignored the rule. The word *effective* carries all of it, and it can't be read off a spec sheet.

When someone asked about SSDs in 2011, Grittner said it means "how many resources are reads typically waiting on", and added, "Perhaps a better name for that could be chosen"[^aug2011]. The Postgres wiki still says nobody has checked the formula on SSDs[^wiki].

I can add one data point, and it's an awkward one.

## The answer moved while nobody was looking

I measured the fast disk on 26 December, and 16 connections won. Two days later I started the same virtual machine again, with the same database and the same query, and repeated the sweep.

```chart title="Same query, same code: 16 connections won on the 26th, 100 won on the 28th" sub="throughput as a share of that day's best, by pool size (log scale)" note="Medians of 5 runs. Best rates: 2,394 queries a second on 26 December, 1,456 on 28 December." alt="Two curves of throughput against pool size from 1 to 200. 26 December: 20 percent at 1 connection, 63 at 5, 100 at 16, 80 at 100. 28 December, highlighted: 20 percent at 1, 54 at 8, 74 at 16, 91 at 50, 100 at 100, 95 at 200."
curves
x connections in the pool
unit %
accent "28 December"
curve "26 December" 1:20 2:40 4:56 5:63 8:80 12:92 16:100 20:96 30:94 50:93 100:80 200:73
curve "28 December" 1:20 2:33 4:44 8:54 16:74 20:73 30:81 50:91 100:100 200:95
```

Now 100 won, and 16 gave up 26% of what it could do. Nothing in the code had changed. The disk underneath was slower that day: it managed about 36,000 random reads a second, down from 120,000.

If I'd set `maximumPoolSize` to 16 on the 26th and written "tested" beside it, I'd have been wrong by the 28th. A pool size is a measurement of your storage and your cache on one particular day.

So keep the method, not the number. Start at twice your cores and keep doubling while throughput climbs by at least 10%.

The first time I ran that, it stopped at 4 with the cores mostly idle, because one noisy step looked flat. It needs two flat steps in a row before it gives up, and it compares each step with the last one that paid. Here it is on the slower day, where 8 fell just short, so 16 is measured against 4:

```text
   4 connections    786/s
   8 connections    865/s  +10%
  16 connections   1046/s  +33%
  32 connections   1178/s  +13%
  64 connections   1434/s  +22%
 128 connections   1519/s   +6%
 256 connections   1390/s   -3%
keep 64
```

Two more runs kept 64 and 128. The slow disk kept 128, the rationed one 8, and memory 4 or 8. Each run takes about a minute, so you can repeat it after every migration.

## Three full pools

Your alert fires: every connection is in use and threads are queueing. All three of these pools look like that, and one dot is ten waiting threads.

Which one would you make bigger? Pick before you read on.

```sketch w="720" h="268" title="Same alert, three causes: every connection is taken and threads are queueing" alt="Three panels, each with a crowd of waiting threads above a pool of four connections, all in use. Pool A: 132 threads waiting, cores 100 percent busy. Pool B: 394 waiting, all four connections waiting on disk, cores 9 percent busy. Pool C: 634 waiting, all four idle in transaction, cores 3 percent busy."
<text class="tb" x="118" y="28" text-anchor="middle">pool A</text><circle class="c" cx="52" cy="50" r="3.9"/><circle class="c" cx="63" cy="50" r="3.9"/><circle class="c" cx="74" cy="50" r="3.9"/><circle class="c" cx="85" cy="50" r="3.9"/><circle class="c" cx="96" cy="50" r="3.9"/><circle class="c" cx="107" cy="50" r="3.9"/><circle class="c" cx="118" cy="50" r="3.9"/><circle class="c" cx="129" cy="50" r="3.9"/><circle class="c" cx="140" cy="50" r="3.9"/><circle class="c" cx="151" cy="50" r="3.9"/><circle class="c" cx="162" cy="50" r="3.9"/><circle class="c" cx="173" cy="50" r="3.9"/><circle class="c" cx="184" cy="50" r="3.9"/><text class="t" x="118" y="124" text-anchor="middle">132 threads waiting</text><path class="ln" d="M118 134 V152" marker-end="url(#sk-ah)"/><rect class="box" x="44" y="158" width="148" height="52" rx="8"/><rect class="grn" x="58" y="171" width="26" height="26" rx="3"/><rect class="grn" x="90" y="171" width="26" height="26" rx="3"/><rect class="grn" x="122" y="171" width="26" height="26" rx="3"/><rect class="grn" x="154" y="171" width="26" height="26" rx="3"/><text class="t" x="118" y="234" text-anchor="middle">cores 100% busy</text><text class="ts" x="118" y="254" text-anchor="middle">4 of 4 in use</text>
<text class="tb" x="358" y="28" text-anchor="middle">pool B</text><circle class="c" cx="292" cy="50" r="3.9"/><circle class="c" cx="303" cy="50" r="3.9"/><circle class="c" cx="314" cy="50" r="3.9"/><circle class="c" cx="325" cy="50" r="3.9"/><circle class="c" cx="336" cy="50" r="3.9"/><circle class="c" cx="347" cy="50" r="3.9"/><circle class="c" cx="358" cy="50" r="3.9"/><circle class="c" cx="369" cy="50" r="3.9"/><circle class="c" cx="380" cy="50" r="3.9"/><circle class="c" cx="391" cy="50" r="3.9"/><circle class="c" cx="402" cy="50" r="3.9"/><circle class="c" cx="413" cy="50" r="3.9"/><circle class="c" cx="424" cy="50" r="3.9"/><circle class="c" cx="292" cy="61" r="3.9"/><circle class="c" cx="303" cy="61" r="3.9"/><circle class="c" cx="314" cy="61" r="3.9"/><circle class="c" cx="325" cy="61" r="3.9"/><circle class="c" cx="336" cy="61" r="3.9"/><circle class="c" cx="347" cy="61" r="3.9"/><circle class="c" cx="358" cy="61" r="3.9"/><circle class="c" cx="369" cy="61" r="3.9"/><circle class="c" cx="380" cy="61" r="3.9"/><circle class="c" cx="391" cy="61" r="3.9"/><circle class="c" cx="402" cy="61" r="3.9"/><circle class="c" cx="413" cy="61" r="3.9"/><circle class="c" cx="424" cy="61" r="3.9"/><circle class="c" cx="292" cy="72" r="3.9"/><circle class="c" cx="303" cy="72" r="3.9"/><circle class="c" cx="314" cy="72" r="3.9"/><circle class="c" cx="325" cy="72" r="3.9"/><circle class="c" cx="336" cy="72" r="3.9"/><circle class="c" cx="347" cy="72" r="3.9"/><circle class="c" cx="358" cy="72" r="3.9"/><circle class="c" cx="369" cy="72" r="3.9"/><circle class="c" cx="380" cy="72" r="3.9"/><circle class="c" cx="391" cy="72" r="3.9"/><circle class="c" cx="402" cy="72" r="3.9"/><circle class="c" cx="413" cy="72" r="3.9"/><circle class="c" cx="424" cy="72" r="3.9"/><text class="t" x="358" y="124" text-anchor="middle">394 threads waiting</text><path class="ln" d="M358 134 V152" marker-end="url(#sk-ah)"/><rect class="box" x="284" y="158" width="148" height="52" rx="8"/><rect class="blu" x="298" y="171" width="26" height="26" rx="3"/><rect class="blu" x="330" y="171" width="26" height="26" rx="3"/><rect class="blu" x="362" y="171" width="26" height="26" rx="3"/><rect class="blu" x="394" y="171" width="26" height="26" rx="3"/><text class="t" x="358" y="234" text-anchor="middle">cores 9% busy</text><text class="ts" x="358" y="254" text-anchor="middle">4 of 4 waiting on disk</text>
<text class="tb" x="598" y="28" text-anchor="middle">pool C</text><circle class="c" cx="532" cy="50" r="3.9"/><circle class="c" cx="543" cy="50" r="3.9"/><circle class="c" cx="554" cy="50" r="3.9"/><circle class="c" cx="565" cy="50" r="3.9"/><circle class="c" cx="576" cy="50" r="3.9"/><circle class="c" cx="587" cy="50" r="3.9"/><circle class="c" cx="598" cy="50" r="3.9"/><circle class="c" cx="609" cy="50" r="3.9"/><circle class="c" cx="620" cy="50" r="3.9"/><circle class="c" cx="631" cy="50" r="3.9"/><circle class="c" cx="642" cy="50" r="3.9"/><circle class="c" cx="653" cy="50" r="3.9"/><circle class="c" cx="664" cy="50" r="3.9"/><circle class="c" cx="532" cy="61" r="3.9"/><circle class="c" cx="543" cy="61" r="3.9"/><circle class="c" cx="554" cy="61" r="3.9"/><circle class="c" cx="565" cy="61" r="3.9"/><circle class="c" cx="576" cy="61" r="3.9"/><circle class="c" cx="587" cy="61" r="3.9"/><circle class="c" cx="598" cy="61" r="3.9"/><circle class="c" cx="609" cy="61" r="3.9"/><circle class="c" cx="620" cy="61" r="3.9"/><circle class="c" cx="631" cy="61" r="3.9"/><circle class="c" cx="642" cy="61" r="3.9"/><circle class="c" cx="653" cy="61" r="3.9"/><circle class="c" cx="664" cy="61" r="3.9"/><circle class="c" cx="532" cy="72" r="3.9"/><circle class="c" cx="543" cy="72" r="3.9"/><circle class="c" cx="554" cy="72" r="3.9"/><circle class="c" cx="565" cy="72" r="3.9"/><circle class="c" cx="576" cy="72" r="3.9"/><circle class="c" cx="587" cy="72" r="3.9"/><circle class="c" cx="598" cy="72" r="3.9"/><circle class="c" cx="609" cy="72" r="3.9"/><circle class="c" cx="620" cy="72" r="3.9"/><circle class="c" cx="631" cy="72" r="3.9"/><circle class="c" cx="642" cy="72" r="3.9"/><circle class="c" cx="653" cy="72" r="3.9"/><circle class="c" cx="664" cy="72" r="3.9"/><circle class="c" cx="532" cy="83" r="3.9"/><circle class="c" cx="543" cy="83" r="3.9"/><circle class="c" cx="554" cy="83" r="3.9"/><circle class="c" cx="565" cy="83" r="3.9"/><circle class="c" cx="576" cy="83" r="3.9"/><circle class="c" cx="587" cy="83" r="3.9"/><circle class="c" cx="598" cy="83" r="3.9"/><circle class="c" cx="609" cy="83" r="3.9"/><circle class="c" cx="620" cy="83" r="3.9"/><circle class="c" cx="631" cy="83" r="3.9"/><circle class="c" cx="642" cy="83" r="3.9"/><circle class="c" cx="653" cy="83" r="3.9"/><circle class="c" cx="664" cy="83" r="3.9"/><circle class="c" cx="532" cy="94" r="3.9"/><circle class="c" cx="543" cy="94" r="3.9"/><circle class="c" cx="554" cy="94" r="3.9"/><circle class="c" cx="565" cy="94" r="3.9"/><circle class="c" cx="576" cy="94" r="3.9"/><circle class="c" cx="587" cy="94" r="3.9"/><circle class="c" cx="598" cy="94" r="3.9"/><circle class="c" cx="609" cy="94" r="3.9"/><circle class="c" cx="620" cy="94" r="3.9"/><circle class="c" cx="631" cy="94" r="3.9"/><circle class="c" cx="642" cy="94" r="3.9"/><text class="t" x="598" y="124" text-anchor="middle">634 threads waiting</text><path class="ln" d="M598 134 V152" marker-end="url(#sk-ah)"/><rect class="box" x="524" y="158" width="148" height="52" rx="8"/><rect class="lav" x="538" y="171" width="26" height="26" rx="3"/><rect class="lav" x="570" y="171" width="26" height="26" rx="3"/><rect class="lav" x="602" y="171" width="26" height="26" rx="3"/><rect class="lav" x="634" y="171" width="26" height="26" rx="3"/><text class="t" x="598" y="234" text-anchor="middle">cores 3% busy</text><text class="ts" x="598" y="254" text-anchor="middle">4 of 4 idle in transaction</text>
<path class="lm" d="M242 20 V262"/>
<path class="lm" d="M482 20 V262"/>
<!-- narrow 340 412 -->
<text class="tb" x="12" y="20">pool A</text><circle class="c" cx="16" cy="40" r="3.9"/><circle class="c" cx="27" cy="40" r="3.9"/><circle class="c" cx="38" cy="40" r="3.9"/><circle class="c" cx="49" cy="40" r="3.9"/><circle class="c" cx="60" cy="40" r="3.9"/><circle class="c" cx="71" cy="40" r="3.9"/><circle class="c" cx="82" cy="40" r="3.9"/><circle class="c" cx="93" cy="40" r="3.9"/><circle class="c" cx="104" cy="40" r="3.9"/><circle class="c" cx="115" cy="40" r="3.9"/><circle class="c" cx="126" cy="40" r="3.9"/><circle class="c" cx="137" cy="40" r="3.9"/><circle class="c" cx="148" cy="40" r="3.9"/><text class="t" x="12" y="112">132 waiting</text><path class="ln" d="M164 62 H184" marker-end="url(#sk-ah)"/><rect class="box" x="190" y="36" width="138" height="52" rx="8"/><rect class="grn" x="202" y="49" width="24" height="26" rx="3"/><rect class="grn" x="232" y="49" width="24" height="26" rx="3"/><rect class="grn" x="262" y="49" width="24" height="26" rx="3"/><rect class="grn" x="292" y="49" width="24" height="26" rx="3"/><text class="t" x="259" y="106" text-anchor="middle">cores 100% busy</text><text class="ts" x="332" y="124" text-anchor="end">4 of 4 in use</text>
<text class="tb" x="12" y="160">pool B</text><circle class="c" cx="16" cy="180" r="3.9"/><circle class="c" cx="27" cy="180" r="3.9"/><circle class="c" cx="38" cy="180" r="3.9"/><circle class="c" cx="49" cy="180" r="3.9"/><circle class="c" cx="60" cy="180" r="3.9"/><circle class="c" cx="71" cy="180" r="3.9"/><circle class="c" cx="82" cy="180" r="3.9"/><circle class="c" cx="93" cy="180" r="3.9"/><circle class="c" cx="104" cy="180" r="3.9"/><circle class="c" cx="115" cy="180" r="3.9"/><circle class="c" cx="126" cy="180" r="3.9"/><circle class="c" cx="137" cy="180" r="3.9"/><circle class="c" cx="148" cy="180" r="3.9"/><circle class="c" cx="16" cy="191" r="3.9"/><circle class="c" cx="27" cy="191" r="3.9"/><circle class="c" cx="38" cy="191" r="3.9"/><circle class="c" cx="49" cy="191" r="3.9"/><circle class="c" cx="60" cy="191" r="3.9"/><circle class="c" cx="71" cy="191" r="3.9"/><circle class="c" cx="82" cy="191" r="3.9"/><circle class="c" cx="93" cy="191" r="3.9"/><circle class="c" cx="104" cy="191" r="3.9"/><circle class="c" cx="115" cy="191" r="3.9"/><circle class="c" cx="126" cy="191" r="3.9"/><circle class="c" cx="137" cy="191" r="3.9"/><circle class="c" cx="148" cy="191" r="3.9"/><circle class="c" cx="16" cy="202" r="3.9"/><circle class="c" cx="27" cy="202" r="3.9"/><circle class="c" cx="38" cy="202" r="3.9"/><circle class="c" cx="49" cy="202" r="3.9"/><circle class="c" cx="60" cy="202" r="3.9"/><circle class="c" cx="71" cy="202" r="3.9"/><circle class="c" cx="82" cy="202" r="3.9"/><circle class="c" cx="93" cy="202" r="3.9"/><circle class="c" cx="104" cy="202" r="3.9"/><circle class="c" cx="115" cy="202" r="3.9"/><circle class="c" cx="126" cy="202" r="3.9"/><circle class="c" cx="137" cy="202" r="3.9"/><circle class="c" cx="148" cy="202" r="3.9"/><text class="t" x="12" y="252">394 waiting</text><path class="ln" d="M164 202 H184" marker-end="url(#sk-ah)"/><rect class="box" x="190" y="176" width="138" height="52" rx="8"/><rect class="blu" x="202" y="189" width="24" height="26" rx="3"/><rect class="blu" x="232" y="189" width="24" height="26" rx="3"/><rect class="blu" x="262" y="189" width="24" height="26" rx="3"/><rect class="blu" x="292" y="189" width="24" height="26" rx="3"/><text class="t" x="259" y="246" text-anchor="middle">cores 9% busy</text><text class="ts" x="332" y="264" text-anchor="end">4 of 4 waiting on disk</text>
<text class="tb" x="12" y="300">pool C</text><circle class="c" cx="16" cy="320" r="3.9"/><circle class="c" cx="27" cy="320" r="3.9"/><circle class="c" cx="38" cy="320" r="3.9"/><circle class="c" cx="49" cy="320" r="3.9"/><circle class="c" cx="60" cy="320" r="3.9"/><circle class="c" cx="71" cy="320" r="3.9"/><circle class="c" cx="82" cy="320" r="3.9"/><circle class="c" cx="93" cy="320" r="3.9"/><circle class="c" cx="104" cy="320" r="3.9"/><circle class="c" cx="115" cy="320" r="3.9"/><circle class="c" cx="126" cy="320" r="3.9"/><circle class="c" cx="137" cy="320" r="3.9"/><circle class="c" cx="148" cy="320" r="3.9"/><circle class="c" cx="16" cy="331" r="3.9"/><circle class="c" cx="27" cy="331" r="3.9"/><circle class="c" cx="38" cy="331" r="3.9"/><circle class="c" cx="49" cy="331" r="3.9"/><circle class="c" cx="60" cy="331" r="3.9"/><circle class="c" cx="71" cy="331" r="3.9"/><circle class="c" cx="82" cy="331" r="3.9"/><circle class="c" cx="93" cy="331" r="3.9"/><circle class="c" cx="104" cy="331" r="3.9"/><circle class="c" cx="115" cy="331" r="3.9"/><circle class="c" cx="126" cy="331" r="3.9"/><circle class="c" cx="137" cy="331" r="3.9"/><circle class="c" cx="148" cy="331" r="3.9"/><circle class="c" cx="16" cy="342" r="3.9"/><circle class="c" cx="27" cy="342" r="3.9"/><circle class="c" cx="38" cy="342" r="3.9"/><circle class="c" cx="49" cy="342" r="3.9"/><circle class="c" cx="60" cy="342" r="3.9"/><circle class="c" cx="71" cy="342" r="3.9"/><circle class="c" cx="82" cy="342" r="3.9"/><circle class="c" cx="93" cy="342" r="3.9"/><circle class="c" cx="104" cy="342" r="3.9"/><circle class="c" cx="115" cy="342" r="3.9"/><circle class="c" cx="126" cy="342" r="3.9"/><circle class="c" cx="137" cy="342" r="3.9"/><circle class="c" cx="148" cy="342" r="3.9"/><circle class="c" cx="16" cy="353" r="3.9"/><circle class="c" cx="27" cy="353" r="3.9"/><circle class="c" cx="38" cy="353" r="3.9"/><circle class="c" cx="49" cy="353" r="3.9"/><circle class="c" cx="60" cy="353" r="3.9"/><circle class="c" cx="71" cy="353" r="3.9"/><circle class="c" cx="82" cy="353" r="3.9"/><circle class="c" cx="93" cy="353" r="3.9"/><circle class="c" cx="104" cy="353" r="3.9"/><circle class="c" cx="115" cy="353" r="3.9"/><circle class="c" cx="126" cy="353" r="3.9"/><circle class="c" cx="137" cy="353" r="3.9"/><circle class="c" cx="148" cy="353" r="3.9"/><circle class="c" cx="16" cy="364" r="3.9"/><circle class="c" cx="27" cy="364" r="3.9"/><circle class="c" cx="38" cy="364" r="3.9"/><circle class="c" cx="49" cy="364" r="3.9"/><circle class="c" cx="60" cy="364" r="3.9"/><circle class="c" cx="71" cy="364" r="3.9"/><circle class="c" cx="82" cy="364" r="3.9"/><circle class="c" cx="93" cy="364" r="3.9"/><circle class="c" cx="104" cy="364" r="3.9"/><circle class="c" cx="115" cy="364" r="3.9"/><circle class="c" cx="126" cy="364" r="3.9"/><text class="t" x="12" y="392">634 waiting</text><path class="ln" d="M164 342 H184" marker-end="url(#sk-ah)"/><rect class="box" x="190" y="316" width="138" height="52" rx="8"/><rect class="lav" x="202" y="329" width="24" height="26" rx="3"/><rect class="lav" x="232" y="329" width="24" height="26" rx="3"/><rect class="lav" x="262" y="329" width="24" height="26" rx="3"/><rect class="lav" x="292" y="329" width="24" height="26" rx="3"/><text class="t" x="259" y="386" text-anchor="middle">cores 3% busy</text><text class="ts" x="332" y="404" text-anchor="end">4 of 4 idle in transaction</text>
<path class="lm" d="M10 136 H330"/>
<path class="lm" d="M10 276 H330"/>
```

- **Pool A is doing its job.** The clerks are flat out. Going from 4 connections to 20 changed 2,664 queries a second into 2,616. You need cheaper queries or more cores.
- **Pool B is too small.** Everyone is in the archive and the clerks are idle. This is the one to raise: 100 connections did 17 times the work.
- **Pool C is a trap.** Each request reads a row, calls another service for 50 ms, then writes, and it keeps its connection the whole time. The file sits open on the counter while someone makes a phone call.

Raising pool C to 20 makes the alert go away. Giving the connection back before the phone call fixes it: the same pool of 4 went from a median of 8.4 seconds to 51 ms.

You can tell them apart in a minute. Check the CPU first: if it's flat out, you have pool A. If not, ask Postgres[^stat] what the connections are doing:

```sql
select state, wait_event_type, count(*)
from pg_stat_activity
where backend_type = 'client backend'
group by 1, 2;
```

`active` with `IO` is pool B. `idle in transaction` is pool C.

The courthouse had a fourth case covered: giant reports. Two or three of those can fill a small pool, so its lowest priority queue, for "very long-running reports", got "only a single connection"[^sep2012].

I tried that against 500 quick queries a second. In one shared pool of 4, the slowest 1% took 2.7 seconds or more.

With a separate pool of 1 for the reports, that fell to 6 ms.

## Ten departments, one counter

You've measured, and your database wants 20. You set `maximumPoolSize` to 20 and deploy ten pods. Each of them opens 20 of its own, and Postgres allows 100 in total by default[^maxconn].

```sketch w="720" h="218" title="Ten pods of 20 ask for 200 connections. PgBouncer needs 8" alt="Left: ten pods point at one Postgres box that holds 97 connections and then refuses; five of the arrows end in a cross, with the note 5 pods never start, and p99 is 138 ms. Right: ten pods point at PgBouncer, which holds 200 clients and opens 8 connections to Postgres, with p99 52 ms."
<text class="tb" x="170" y="26" text-anchor="middle">straight to Postgres</text>
<rect class="pch" x="20" y="44" width="24" height="24" rx="4"/><path class="ln" d="M32 70 V104"/>
<rect class="pch" x="50" y="44" width="24" height="24" rx="4"/><path class="ln" d="M62 70 V104"/>
<rect class="pch" x="80" y="44" width="24" height="24" rx="4"/><path class="ln" d="M92 70 V104"/>
<rect class="pch" x="110" y="44" width="24" height="24" rx="4"/><path class="ln" d="M122 70 V104"/>
<rect class="pch" x="140" y="44" width="24" height="24" rx="4"/><path class="ln" d="M152 70 V104"/>
<rect class="pch" x="170" y="44" width="24" height="24" rx="4"/><path class="la" d="M182 70 V92"/><text class="ta" x="182" y="110" text-anchor="middle">✕</text>
<rect class="pch" x="200" y="44" width="24" height="24" rx="4"/><path class="la" d="M212 70 V92"/><text class="ta" x="212" y="110" text-anchor="middle">✕</text>
<rect class="pch" x="230" y="44" width="24" height="24" rx="4"/><path class="la" d="M242 70 V92"/><text class="ta" x="242" y="110" text-anchor="middle">✕</text>
<rect class="pch" x="260" y="44" width="24" height="24" rx="4"/><path class="la" d="M272 70 V92"/><text class="ta" x="272" y="110" text-anchor="middle">✕</text>
<rect class="pch" x="290" y="44" width="24" height="24" rx="4"/><path class="la" d="M302 70 V92"/><text class="ta" x="302" y="110" text-anchor="middle">✕</text>
<rect class="box" x="20" y="116" width="294" height="54" rx="8"/>
<text class="t" x="167" y="140" text-anchor="middle">97 connections, then it refuses</text>
<text class="ts" x="167" y="158" text-anchor="middle">p99 138 ms</text>
<text class="hand" x="250" y="206" text-anchor="middle">5 pods never start</text>
<text class="tb" x="540" y="26" text-anchor="middle">through PgBouncer</text>
<rect class="pch" x="392" y="44" width="24" height="24" rx="4"/><path class="ln" d="M404 70 V96"/>
<rect class="pch" x="422" y="44" width="24" height="24" rx="4"/><path class="ln" d="M434 70 V96"/>
<rect class="pch" x="452" y="44" width="24" height="24" rx="4"/><path class="ln" d="M464 70 V96"/>
<rect class="pch" x="482" y="44" width="24" height="24" rx="4"/><path class="ln" d="M494 70 V96"/>
<rect class="pch" x="512" y="44" width="24" height="24" rx="4"/><path class="ln" d="M524 70 V96"/>
<rect class="pch" x="542" y="44" width="24" height="24" rx="4"/><path class="ln" d="M554 70 V96"/>
<rect class="pch" x="572" y="44" width="24" height="24" rx="4"/><path class="ln" d="M584 70 V96"/>
<rect class="pch" x="602" y="44" width="24" height="24" rx="4"/><path class="ln" d="M614 70 V96"/>
<rect class="pch" x="632" y="44" width="24" height="24" rx="4"/><path class="ln" d="M644 70 V96"/>
<rect class="pch" x="662" y="44" width="24" height="24" rx="4"/><path class="ln" d="M674 70 V96"/>
<rect class="lav" x="392" y="100" width="294" height="34" rx="8"/>
<text class="t" x="539" y="122" text-anchor="middle">PgBouncer, 200 clients</text>
<path class="ln" d="M539 136 V154" marker-end="url(#sk-ah)"/>
<rect class="grn" x="452" y="158" width="174" height="50" rx="8"/>
<text class="t" x="539" y="180" text-anchor="middle">8 connections</text>
<text class="ts" x="539" y="198" text-anchor="middle">p99 52 ms</text>
<path class="lm" d="M350 20 V206"/>
<!-- narrow 340 444 -->
<g>
<text class="tb" x="170" y="26" text-anchor="middle">straight to Postgres</text>
<rect class="pch" x="20" y="44" width="24" height="24" rx="4"/><path class="ln" d="M32 70 V104"/>
<rect class="pch" x="50" y="44" width="24" height="24" rx="4"/><path class="ln" d="M62 70 V104"/>
<rect class="pch" x="80" y="44" width="24" height="24" rx="4"/><path class="ln" d="M92 70 V104"/>
<rect class="pch" x="110" y="44" width="24" height="24" rx="4"/><path class="ln" d="M122 70 V104"/>
<rect class="pch" x="140" y="44" width="24" height="24" rx="4"/><path class="ln" d="M152 70 V104"/>
<rect class="pch" x="170" y="44" width="24" height="24" rx="4"/><path class="la" d="M182 70 V92"/><text class="ta" x="182" y="110" text-anchor="middle">✕</text>
<rect class="pch" x="200" y="44" width="24" height="24" rx="4"/><path class="la" d="M212 70 V92"/><text class="ta" x="212" y="110" text-anchor="middle">✕</text>
<rect class="pch" x="230" y="44" width="24" height="24" rx="4"/><path class="la" d="M242 70 V92"/><text class="ta" x="242" y="110" text-anchor="middle">✕</text>
<rect class="pch" x="260" y="44" width="24" height="24" rx="4"/><path class="la" d="M272 70 V92"/><text class="ta" x="272" y="110" text-anchor="middle">✕</text>
<rect class="pch" x="290" y="44" width="24" height="24" rx="4"/><path class="la" d="M302 70 V92"/><text class="ta" x="302" y="110" text-anchor="middle">✕</text>
<rect class="box" x="20" y="116" width="294" height="54" rx="8"/>
<text class="t" x="167" y="140" text-anchor="middle">97 connections, then it refuses</text>
<text class="ts" x="167" y="158" text-anchor="middle">p99 138 ms</text>
<text class="hand" x="250" y="206" text-anchor="middle">5 pods never start</text>
</g><path class="lm" d="M10 222 H330"/><g transform="translate(-370 226)">
<text class="tb" x="540" y="26" text-anchor="middle">through PgBouncer</text>
<rect class="pch" x="392" y="44" width="24" height="24" rx="4"/><path class="ln" d="M404 70 V96"/>
<rect class="pch" x="422" y="44" width="24" height="24" rx="4"/><path class="ln" d="M434 70 V96"/>
<rect class="pch" x="452" y="44" width="24" height="24" rx="4"/><path class="ln" d="M464 70 V96"/>
<rect class="pch" x="482" y="44" width="24" height="24" rx="4"/><path class="ln" d="M494 70 V96"/>
<rect class="pch" x="512" y="44" width="24" height="24" rx="4"/><path class="ln" d="M524 70 V96"/>
<rect class="pch" x="542" y="44" width="24" height="24" rx="4"/><path class="ln" d="M554 70 V96"/>
<rect class="pch" x="572" y="44" width="24" height="24" rx="4"/><path class="ln" d="M584 70 V96"/>
<rect class="pch" x="602" y="44" width="24" height="24" rx="4"/><path class="ln" d="M614 70 V96"/>
<rect class="pch" x="632" y="44" width="24" height="24" rx="4"/><path class="ln" d="M644 70 V96"/>
<rect class="pch" x="662" y="44" width="24" height="24" rx="4"/><path class="ln" d="M674 70 V96"/>
<rect class="lav" x="392" y="100" width="294" height="34" rx="8"/>
<text class="t" x="539" y="122" text-anchor="middle">PgBouncer, 200 clients</text>
<path class="ln" d="M539 136 V154" marker-end="url(#sk-ah)"/>
<rect class="grn" x="452" y="158" width="174" height="50" rx="8"/>
<text class="t" x="539" y="180" text-anchor="middle">8 connections</text>
<text class="ts" x="539" y="198" text-anchor="middle">p99 52 ms</text>
</g>
```

On the left, I started the pods one after another, the way a rolling deploy does. The first few took every slot, and five of the ten never came up. The number you measured belongs to the *database*, so divide it by the pods you'll have in the middle of a deploy, when old and new run side by side.

If that leaves each pod with one or two, put a single counter in front. PgBouncer can lend out a real connection for one transaction at a time[^pgbconf], so 200 client connections ran on 8.

The catch is anything that outlives a transaction. I ran `SET work_mem` as one client, and the next client got my setting.

<details>
<summary>The settings around the pool, each one run</summary>

- **`connectionTimeout`** (30 s by default[^readme]): how long a request stands in the hallway. With 4,000 requests a second hitting a database that could do about 2,600, the default answered 15% of them within a second. At 250 ms it answered 61%, and the rest failed fast.
- **`minimumIdle`**: leave it alone, as HikariCP advises[^readme], and the pool stays a fixed size. Opening a connection took 3.0 ms here, borrowing one 0.04 ms.
- **`maxLifetime`** (30 min[^readme]): keep it shorter than whatever else closes your connections. HikariCP tested and replaced a dead connection that had been quiet for 2 seconds. One killed 50 ms after its last use went straight to a request, which failed.
- **Two connections per request**: 8 threads that each need a second connection while holding the first got nothing from a pool of 8. All 8 timed out. A pool of 9 finished in 26 ms. The safe minimum is threads × (connections each − 1) + 1[^hikari].
- **`idle_in_transaction_session_timeout`** (Postgres, off by default[^pgclient]): closes sessions like pool C's, so one forgotten transaction can't hold a slot forever.
- **`max_prepared_statements`** (PgBouncer): at 0, the Java driver failed with `prepared statement "S_13" already exists`. It's 200 by default since 1.24[^pgblog], but Ubuntu 24.04 ships 1.22. `SET` never works in transaction mode[^pgbfeat].

</details>

<details>
<summary>The math behind the clerks</summary>

If a query computes for $C$ and waits for $W$, one core can keep $1 + W/C$ of them going, so

$$N = \text{cores} \times \left(1 + \frac{W}{C}\right)$$

It's the same rule Java developers use for thread pools[^goetz]. Set $W = C$ and you get cores × 2.

For Figure 2's three queries it gives 2, 5 and 64. The runs preferred about 4, 16 and 100, always more. The likely reason is that files don't come back from the archive evenly: with exactly enough of them, a clerk is sometimes idle and sometimes swamped, so a few spares pay for themselves. That's why the recipe starts low and doubles instead of trusting the formula.

HikariCP's page says SSDs should push you closer to the core count, because they block less[^hikari]. On this machine even the fast disk wanted eight times the cores.

</details>

## Back at the courthouse

So: 65 connections, a server that's nearly full, one knob.

You now know what to look at before touching it. The server was "approaching saturation"[^aug2013] and heavily cached, so the last 30 connections had little to wait for downstairs. Most likely they were waiting for a clerk, *at* the counter, in everyone's way.

In 2011 Grittner thought it "nearly inevitable that PostgreSQL will eventually add some sort of admission policy"[^apr2011], a guard at its own door. Postgres 19 came out in November 2026, and its connection settings still don't include one[^maxconn].

Until they do, your pool is the guard, and the best instruction for it is in the 2013 email, right after the 65 and the 35: "your ideal pool size can only be determined through testing"[^aug2013].

## Try it

You need a Linux machine you can be root on, with 4 cores, Postgres 16 and JDK 21. The [lab folder](/labs/connection-pool-sizing/experiments.sh) has every script, and [the raw output](/labs/connection-pool-sizing/results/disk-ssd.txt) behind every number.

```zsh
git clone --depth 1 https://github.com/samadeep/samadeep.github.io
cd samadeep.github.io/public/labs/connection-pool-sizing
./setup.sh                 # HikariCP, the driver, a database
./experiments.sh find      # double until it stops paying
```

<details>
<summary>What these runs don't show</summary>

- **One small machine.** Two cores for Postgres on a shared virtual machine whose speed drifted by about 10% between runs, so sizes were shuffled, repeated and reported as medians. Gaps under 10% mean nothing here. The PgBouncer, pod and pool deadlock runs were done one to three times.
- **An imitated slow disk.** The slow disk is the fast one with 1 ms added to every read, and the ration is a kernel limit. No managed database was tested.
- **A harsh query.** 32 random rows from a table five times bigger than the memory Postgres was given is a lot of waiting. Yours probably sits between that and the in-memory case.
- **Big servers.** Robert Haas argued in 2012 that small pools help mostly by avoiding lock contention inside Postgres, more than by matching the hardware[^haas2]. That needs many cores to show. Two short runs hint at it: going from 4 to 270 connections cost Postgres 9.3 22% of its in-memory throughput, and Postgres 19 4%.
- **The courthouse.** Its numbers come from Grittner's emails between 2009 and 2013, which don't always agree: the pool was cut from 65, 60 or 55, to 35 or 30. The disk count of three is my arithmetic, not Grittner's.

</details>

[^aug2013]: Kevin Grittner, [Re: How clustering for scale out works in PostgreSQL](https://www.postgresql.org/message-id/1377960241.19370.YahooMailNeo@web162901.mail.bf1.yahoo.com), pgsql-performance, 31 August 2013.
[^sep2012]: Kevin Grittner, [Re: Wiki link for max_connections?](https://www.postgresql.org/message-id/5045D4DE0200002500049E0A%40gw.wicourts.gov), pgsql-hackers, 4 September 2012.
[^jan2010]: Kevin Grittner, [Re: performance config help](https://www.postgresql.org/message-id/4B4B177B020000250002E194%40gw.wicourts.gov), pgsql-performance, 11 January 2010.
[^gp3]: Amazon Web Services, [Amazon EBS General Purpose SSD volumes](https://docs.aws.amazon.com/ebs/latest/userguide/general-purpose.html), read December 2026.
[^aug2011]: Kevin Grittner, [Re: Postgres 8.4 memory related parameters](https://www.postgresql.org/message-id/4E3BBED6020000250003FB6D%40gw.wicourts.gov), pgsql-performance, 5 August 2011.
[^wiki]: PostgreSQL wiki, [Number Of Database Connections](https://wiki.postgresql.org/wiki/Number_Of_Database_Connections), last edited 14 March 2014.
[^stat]: PostgreSQL 19 documentation, [Monitoring statistics](https://www.postgresql.org/docs/current/monitoring-stats.html), `pg_stat_activity`.
[^maxconn]: PostgreSQL 19 documentation, [Connections and Authentication](https://www.postgresql.org/docs/current/runtime-config-connection.html).
[^pgbconf]: PgBouncer, [Configuration](https://www.pgbouncer.org/config.html).
[^readme]: HikariCP, [README](https://github.com/brettwooldridge/HikariCP#readme), configuration section.
[^hikari]: HikariCP wiki, [About Pool Sizing](https://github.com/brettwooldridge/HikariCP/wiki/About-Pool-Sizing).
[^pgclient]: PostgreSQL 19 documentation, [Client Connection Defaults](https://www.postgresql.org/docs/current/runtime-config-client.html).
[^pgblog]: PgBouncer, [Changelog](https://www.pgbouncer.org/changelog.html), versions 1.21 and 1.24.
[^pgbfeat]: PgBouncer, [Features](https://www.pgbouncer.org/features.html).
[^goetz]: The rule is Brian Goetz's, from *Java Concurrency in Practice*, as quoted in Anton Ilinchik, [How to set an ideal thread pool size](https://engineering.zalando.com/posts/2019/04/how-to-set-an-ideal-thread-pool-size.html), Zalando Engineering, 2019.
[^apr2011]: Kevin Grittner, [Re: Linux: more cores = less concurrency](https://www.postgresql.org/message-id/4DA3271D020000250003C682%40gw.wicourts.gov), pgsql-performance, 11 April 2011.
[^haas2]: Robert Haas, [Re: Wiki link for max_connections?](https://www.postgresql.org/message-id/CA+TgmoYZoR7at+6cMEZ4hPt3L=1dP0+FyNxRHRznRzcCe-orEw@mail.gmail.com), pgsql-hackers, 5 September 2012.
