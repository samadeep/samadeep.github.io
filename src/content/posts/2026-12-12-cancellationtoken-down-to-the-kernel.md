---
title: 'Your CancellationToken Ends in a TCP RST'
description: 'How CancellationToken works in C# and .NET: one state int, who runs the callbacks, how linked tokens leak, and the syscalls behind a canceled HttpClient call.'
standfirst: 'Cancel a pending HttpClient call on Linux and the runtime makes zero syscalls to stop the read, then one close() that makes the kernel send a RST.'
hook:
  stat: '0 syscalls'
  caption: 'to cancel a pending socket read on Linux'
date: '2026-12-12'
topic: systems
series: under-the-hood
tags: [dotnet, csharp, cancellation, sockets, epoll, tcp]
---

<aside class="tldr">

**TL;DR** A CancellationToken is one integer that only ever counts up to 2, plus a list of callbacks. Follow one canceled request down through Kestrel, HttpClient and the kernel, and the read you cancel turns out to have never left user space. Hanging up, though, costs you a whole connection.

</aside>

A user opens `/reports/42`, waits 300 milliseconds, and closes the tab. Your endpoint is halfway through a call to another service. How does "nobody is listening any more" travel from a TCP packet to the code doing the work?

In .NET the answer is a `CancellationToken`. Let's follow that one request all the way through, from the struct you pass around down to the packet the kernel sends at the end. Everything here is .NET 10 and ASP.NET Core 10 on Linux; Windows sockets go through IOCP and the bottom half of the story is different.

## Two types, and only one can cancel

Kestrel has to tell your code the client left. But it shouldn't be able to reach in and stop your code, and your code shouldn't be able to cancel Kestrel's other requests. So .NET splits cancellation across two types.

```sketch w="720" h="420" title="The source owns the state; every token is one reference pointing back at it" alt="Left: CancellationTokenSource, a class holding a _state cell set to 0, a callback registry with three callback nodes and two free slots, and dashed lazy cells for WaitHandle and timer. Right: three CancellationToken copies (yours, in HttpClient, in DbCommand), each a single _source reference, with red arrows all pointing at the same _state cell, and CancellationToken.None as a null reference."
<text class="tb" x="200" y="26" text-anchor="middle">CancellationTokenSource</text>
  <text class="ts" x="200" y="44" text-anchor="middle">class, the only thing that can cancel</text>
  <rect class="box" x="40" y="60" width="320" height="262" rx="10"/>
  <text class="tm" x="62" y="98">_state</text>
  <rect class="a" x="160" y="78" width="30" height="30" rx="4"/><text class="tm" x="175" y="98" text-anchor="middle">0</text>
  
  <text class="tm" x="62" y="152">callbacks</text>
  <rect class="pch" x="160" y="132" width="30" height="30" rx="4"/><rect class="pch" x="196" y="132" width="30" height="30" rx="4"/><rect class="pch" x="232" y="132" width="30" height="30" rx="4"/><rect class="e" x="268" y="132" width="30" height="30" rx="4"/><rect class="e" x="304" y="132" width="30" height="30" rx="4"/>
  <text class="ts" x="175" y="180" text-anchor="middle">cb1</text><text class="ts" x="211" y="180" text-anchor="middle">cb2</text><text class="ts" x="247" y="180" text-anchor="middle">cb3</text><text class="ts" x="301" y="180" text-anchor="middle">free</text>
  <text class="tm" x="62" y="224">WaitHandle</text><rect class="e" x="160" y="204" width="30" height="30" rx="4"/><text class="ts" x="202" y="224">allocated only if read</text>
  <text class="tm" x="62" y="282">timer</text><rect class="e" x="160" y="262" width="30" height="30" rx="4"/><text class="ts" x="202" y="282">only after CancelAfter</text>

  <text class="tb" x="570" y="26" text-anchor="middle">CancellationToken</text>
  <text class="ts" x="570" y="44" text-anchor="middle">readonly struct, can only watch</text>
  <g>
    <rect class="lav" x="470" y="78" width="30" height="30" rx="4"/><text class="tm" x="512" y="98">_source</text><text class="ts" x="590" y="98">yours</text>
    <rect class="lav" x="470" y="138" width="30" height="30" rx="4"/><text class="tm" x="512" y="158">_source</text><text class="ts" x="590" y="158">in HttpClient</text>
    <rect class="lav" x="470" y="198" width="30" height="30" rx="4"/><text class="tm" x="512" y="218">_source</text><text class="ts" x="590" y="218">in DbCommand</text>
  </g>
  <path class="la" d="M470 93 H196" marker-end="url(#sk-aa)"/>
  <path class="la" d="M470 153 C400 153 330 100 196 98" marker-end="url(#sk-aa)"/>
  <path class="la" d="M470 213 C390 213 330 106 196 103" marker-end="url(#sk-aa)"/>
  <text class="hand" x="560" y="272">every copy points</text>
  <text class="hand" x="560" y="294">at the same int</text>
  <path class="la" d="M556 266 C520 252 505 240 490 232" marker-end="url(#sk-aa)"/>

  <rect class="e" x="470" y="322" width="30" height="30" rx="4"/><text class="tm" x="512" y="342">null</text><text class="ts" x="560" y="342">CancellationToken.None</text>

  <text class="t" x="44" y="362">&#8226; registrations are nodes in the registry</text>
  <text class="t" x="44" y="386">&#8226; Register(cb) returns a struct handle to one node</text>
  <text class="t" x="470" y="386">&#8226; a token is one reference wide</text>
  <text class="t" x="470" y="410">&#8226; None short-circuits every check</text>
```

Start on the left of Fig. 1. `CancellationTokenSource` is a class that owns everything: the `_state` integer, a registry of callbacks, and two parts that exist only if someone asks for them[^cts].

Now look at the right. Each `CancellationToken` is a struct whose only field is a reference back to the source, so the copies inside `HttpClient` and `DbCommand` read the same integer as yours. Passing a token costs one reference, and nothing that receives it can cancel anything.

## The int only moves forward

What does that integer record? Three values, and Fig. 2 shows how it moves between them.

```sketch w="720" h="230" title="Cancellation is a latch: 0, then 1, then 2, and never back" alt="Three cells in a row: 0 NotCanceled (green), 1 Notifying (peach), 2 NotifyingComplete (grey). Cancel() or a timer moves 0 to 1 with a compare-and-swap; the last callback returning moves 1 to 2. TryReset() loops on 0 but is crossed out on 2."
<rect class="grn" x="70" y="90" width="64" height="64" rx="6"/><text class="tm" x="102" y="128" text-anchor="middle" font-size="22">0</text><text class="ts" x="102" y="176" text-anchor="middle">NotCanceled</text>
  <rect class="pch" x="328" y="90" width="64" height="64" rx="6"/><text class="tm" x="360" y="128" text-anchor="middle" font-size="22">1</text><text class="ts" x="360" y="176" text-anchor="middle">Notifying</text>
  <rect class="c" x="586" y="90" width="64" height="64" rx="6"/><text class="tm" x="618" y="128" text-anchor="middle" font-size="22">2</text><text class="ts" x="618" y="176" text-anchor="middle">NotifyingComplete</text>
  <path class="ln" d="M140 122 H320" marker-end="url(#sk-ah)"/><text class="t" x="230" y="112" text-anchor="middle">Cancel() or timer</text><text class="ts" x="230" y="142" text-anchor="middle">CAS, first caller wins</text>
  <path class="ln" d="M398 122 H578" marker-end="url(#sk-ah)"/><text class="t" x="488" y="112" text-anchor="middle">last callback returns</text>
  <path class="lm" d="M86 88 C76 30 128 30 118 86" marker-end="url(#sk-am)"/><text class="tm" x="102" y="26" text-anchor="middle">TryReset()</text>
  <path class="la" d="M602 88 C592 34 644 34 634 86" stroke-dasharray="4 4"/><path class="la" d="M610 46 L626 62 M626 46 L610 62"/><text class="tm" x="618" y="26" text-anchor="middle">TryReset()</text>
  <text class="hand" x="410" y="218">never goes back to 0: make a new source</text>
  <text class="ts" x="102" y="206" text-anchor="middle">.NET 6+, for pooling</text>
```

The first `Cancel()` moves it from 0 to 1 with a compare-and-swap, so if five threads cancel at once, exactly one wins and runs the callbacks. When they finish, it moves to 2. There's no arrow back, which is why a reader can check the flag without a lock: once it has seen "canceled", the answer can't change underneath it.

`TryReset()` exists for pooling sources, and it only succeeds if the source was never canceled. A source that has fired is spent.

## Whoever calls Cancel() runs your code

Back to our request. The user is gone, and someone calls `Cancel()` on the request's source. Who actually runs your callbacks at that moment?

The news reaches work in two ways. A worker can poll the flag between units of work, or something blocked, like a socket read, can register a callback that wakes it. Our endpoint is waiting on an HTTP call, so it's the second kind: step through Fig. 3.

```sketch w="720" h="330" title="Everything above the worker lane happens inside the Cancel() call" alt="Four lanes: caller thread, source, callbacks, worker. Steps: Cancel() is called; a CAS moves the state from 0 to 1; the wait handle is set and the timer stopped; callbacks cb3, cb2, cb1 run newest first, still on the caller's thread; one of them aborts the socket read; the state becomes 2 and the worker throws OperationCanceledException."
<text class="t" x="16" y="64">caller thread</text><text class="t" x="16" y="144">source</text><text class="t" x="16" y="224">callbacks</text><text class="t" x="16" y="304">worker</text>
  <path class="lm" d="M120 60 H704 M120 140 H704 M120 220 H704 M120 300 H704" stroke-dasharray="2 5"/>
  <rect class="lav" x="124" y="286" width="150" height="28" rx="5"/><text class="ts" x="199" y="304" text-anchor="middle" fill="currentColor">awaiting socket read</text>
  <g data-step="1. The caller invokes Cancel(). Nothing has happened to the worker yet."><path class="la" d="M160 60 V132" marker-end="url(#sk-aa)"/><text class="tm ta" x="168" y="100">Cancel()</text></g>
  <g data-step="2. A compare-and-swap moves _state from 0 to 1. If another thread already won, this call returns here."><rect class="a" x="236" y="124" width="84" height="32" rx="5"/><text class="tm" x="278" y="145" text-anchor="middle">CAS 0 to 1</text></g>
  <g data-step="3. If anyone touched WaitHandle, its event is set now. A pending CancelAfter timer is stopped."><rect class="blu" x="334" y="124" width="132" height="32" rx="5"/><text class="ts" x="400" y="145" text-anchor="middle" fill="currentColor">event, timer</text></g>
  <g data-step="4. Callbacks run synchronously, newest registration first, on the caller's own thread. A slow callback makes Cancel() slow."><path class="ln" d="M490 140 V202" marker-end="url(#sk-ah)"/><rect class="pch" x="476" y="206" width="30" height="28" rx="4"/><rect class="pch" x="512" y="206" width="30" height="28" rx="4"/><rect class="pch" x="548" y="206" width="30" height="28" rx="4"/><text class="ts" x="491" y="250" text-anchor="middle">cb3</text><text class="ts" x="527" y="250" text-anchor="middle">cb2</text><text class="ts" x="563" y="250" text-anchor="middle">cb1</text><text class="hand" x="500" y="96">still the caller's thread</text><path class="la" d="M520 102 C512 118 500 120 494 132" marker-end="url(#sk-aa)"/></g>
  <g data-step="5. The socket callback aborts the pending read, so the blocked await completes with a cancellation."><path class="ln" d="M563 256 V284" marker-end="url(#sk-ah)"/><text class="tm" x="574" y="276">abort read</text></g>
  <g data-step="6. _state becomes 2. The worker's await throws OperationCanceledException carrying the token, and its Task ends Canceled."><rect class="c" x="620" y="124" width="76" height="32" rx="5"/><text class="tm" x="658" y="145" text-anchor="middle">_state 2</text><rect class="a" x="600" y="286" width="104" height="28" rx="5"/><text class="tm" x="652" y="305" text-anchor="middle">throws OCE</text></g>
```

Notice step 4: the callbacks run inside `Cancel()`, on whichever thread called it. So if a callback throws, the exception comes out of `Cancel()` on the canceller's thread, and a slow callback makes `Cancel()` slow.

Kestrel knows this. It never cancels `RequestAborted` from its socket loop; it schedules the cancel as a thread-pool work item, so your callbacks run on a pool thread instead of stalling the connection[^kestrel].

## Linked tokens are held by their parent

Our endpoint also wants to stop after two seconds, or when the app shuts down. `CreateLinkedTokenSource` makes a child that registers a callback on each parent, and that callback cancels the child. That's the entire propagation mechanism, and it means each parent holds on to the child until the child is disposed.

```sketch w="720" h="312" title="Forget the using and a process-lifetime token keeps every child forever" alt="ApplicationStopping's callback registry after 24 requests. Left, with using: 20 dashed empty slots and 4 lavender nodes for requests in flight. Right, without using: 20 pink nodes for finished but never disposed children plus the 4 in flight."
<text class="tb" x="170" y="26" text-anchor="middle">With using</text>
  <text class="tb" x="540" y="26" text-anchor="middle">Without using</text>
  <rect class="e" x="50" y="70" width="24" height="24" rx="3"/><rect class="a" x="420" y="70" width="24" height="24" rx="3"/><rect class="e" x="80" y="70" width="24" height="24" rx="3"/><rect class="a" x="450" y="70" width="24" height="24" rx="3"/><rect class="e" x="110" y="70" width="24" height="24" rx="3"/><rect class="a" x="480" y="70" width="24" height="24" rx="3"/><rect class="e" x="140" y="70" width="24" height="24" rx="3"/><rect class="a" x="510" y="70" width="24" height="24" rx="3"/><rect class="e" x="170" y="70" width="24" height="24" rx="3"/><rect class="a" x="540" y="70" width="24" height="24" rx="3"/><rect class="e" x="200" y="70" width="24" height="24" rx="3"/><rect class="a" x="570" y="70" width="24" height="24" rx="3"/><rect class="e" x="230" y="70" width="24" height="24" rx="3"/><rect class="a" x="600" y="70" width="24" height="24" rx="3"/><rect class="e" x="260" y="70" width="24" height="24" rx="3"/><rect class="a" x="630" y="70" width="24" height="24" rx="3"/><rect class="e" x="50" y="102" width="24" height="24" rx="3"/><rect class="a" x="420" y="102" width="24" height="24" rx="3"/><rect class="e" x="80" y="102" width="24" height="24" rx="3"/><rect class="a" x="450" y="102" width="24" height="24" rx="3"/><rect class="e" x="110" y="102" width="24" height="24" rx="3"/><rect class="a" x="480" y="102" width="24" height="24" rx="3"/><rect class="e" x="140" y="102" width="24" height="24" rx="3"/><rect class="a" x="510" y="102" width="24" height="24" rx="3"/><rect class="e" x="170" y="102" width="24" height="24" rx="3"/><rect class="a" x="540" y="102" width="24" height="24" rx="3"/><rect class="e" x="200" y="102" width="24" height="24" rx="3"/><rect class="a" x="570" y="102" width="24" height="24" rx="3"/><rect class="e" x="230" y="102" width="24" height="24" rx="3"/><rect class="a" x="600" y="102" width="24" height="24" rx="3"/><rect class="e" x="260" y="102" width="24" height="24" rx="3"/><rect class="a" x="630" y="102" width="24" height="24" rx="3"/><rect class="e" x="50" y="134" width="24" height="24" rx="3"/><rect class="a" x="420" y="134" width="24" height="24" rx="3"/><rect class="e" x="80" y="134" width="24" height="24" rx="3"/><rect class="a" x="450" y="134" width="24" height="24" rx="3"/><rect class="e" x="110" y="134" width="24" height="24" rx="3"/><rect class="a" x="480" y="134" width="24" height="24" rx="3"/><rect class="e" x="140" y="134" width="24" height="24" rx="3"/><rect class="a" x="510" y="134" width="24" height="24" rx="3"/><rect class="lav" x="170" y="134" width="24" height="24" rx="3"/><rect class="lav" x="540" y="134" width="24" height="24" rx="3"/><rect class="lav" x="200" y="134" width="24" height="24" rx="3"/><rect class="lav" x="570" y="134" width="24" height="24" rx="3"/><rect class="lav" x="230" y="134" width="24" height="24" rx="3"/><rect class="lav" x="600" y="134" width="24" height="24" rx="3"/><rect class="lav" x="260" y="134" width="24" height="24" rx="3"/><rect class="lav" x="630" y="134" width="24" height="24" rx="3"/><text class="ts" x="50" y="190">dashed: removed by Dispose()</text><text class="ts" x="420" y="190">pink: finished, never disposed</text>
  
  
  <text class="hand" x="540" y="254" text-anchor="middle">each forgotten using is one more square</text>
  <text class="hand" x="540" y="276" text-anchor="middle">on a token that is never disposed</text>
  <text class="t" x="40" y="250">&#8226; parent: ApplicationStopping</text>
  <text class="t" x="40" y="274">&#8226; child: linked, per request</text>
  <text class="t" x="40" y="298">&#8226; Dispose() unregisters the child</text>
```

Compare the halves of Fig. 4 after 24 requests. With `using`, the registry only holds the 4 requests in flight; without it, 20 finished children are still there. At 100 requests a second that's 8.64 million nodes a day, and `ApplicationStopping` is never disposed, so nothing else will ever clean them up.

## Canceled or faulted depends on who threw

Now the two-second timer fires mid-call, and `HttpClient` throws `OperationCanceledException`. Does the task end up Canceled or Faulted?

```sketch w="720" h="250" title="Task.Run only trusts an exception carrying its own token" alt="Left, async method: an OperationCanceledException with any token makes the task Canceled. Right, Task.Run or StartNew: if ex.CancellationToken equals the token it was given, Canceled; otherwise Faulted."
<text class="tb" x="170" y="26" text-anchor="middle">async method</text><text class="ts" x="170" y="44" text-anchor="middle">trusts any OCE</text>
  <text class="tb" x="530" y="26" text-anchor="middle">Task.Run / StartNew</text><text class="ts" x="530" y="44" text-anchor="middle">trusts only its own token</text>
  <path class="lm" d="M360 20 V230"/>
  <rect class="pch" x="100" y="70" width="140" height="40" rx="6"/><text class="tm" x="170" y="95" text-anchor="middle">OCE(any token)</text>
  <path class="ln" d="M170 112 V150" marker-end="url(#sk-ah)"/>
  <rect class="grn" x="100" y="156" width="140" height="40" rx="6"/><text class="t" x="170" y="181" text-anchor="middle">Canceled</text>
  <rect class="blu" x="410" y="70" width="240" height="40" rx="6"/><text class="tm" x="530" y="95" text-anchor="middle">ex.CancellationToken == ct</text>
  <path class="ln" d="M470 112 V150" marker-end="url(#sk-ah)"/><text class="ts" x="460" y="136" text-anchor="end">yes</text>
  <path class="la" d="M590 112 V150" marker-end="url(#sk-aa)"/><text class="ts" x="600" y="136">no</text>
  <rect class="grn" x="410" y="156" width="120" height="40" rx="6"/><text class="t" x="470" y="181" text-anchor="middle">Canceled</text>
  <rect class="a" x="540" y="156" width="110" height="40" rx="6"/><text class="t ta" x="595" y="181" text-anchor="middle">Faulted</text>
  <text class="hand" x="530" y="230" text-anchor="middle">throw via ct.ThrowIfCancellationRequested()</text>
```

An async method marks its task Canceled for any `OperationCanceledException`. `Task.Run` is stricter and faults on an exception from some other token, such as an inner timeout. Throwing through `ct.ThrowIfCancellationRequested()` makes both agree.

## Down to the kernel

So far we've stayed in C#. But a closed tab is a TCP event, and our HTTP call is a socket. Fig. 6 traces both, from the packet that arrives to the packet we send.

```sketch w="720" h="520" title="One closed tab: news travels up one socket, and the hang-up goes down another" alt="Six layers from your code down to the Linux kernel. Left column, read upward: 1 the peer's FIN raises EPOLLRDHUP, 2 epoll_wait returns, 3 recv returns 0 bytes, 4 Kestrel schedules Cancel() on the thread pool, 5 RequestAborted cancels and then the linked token. Right column, read downward on the same pool thread: 6 HttpClient's callback disposes the connection, 7 the queued read is canceled with TryCancel, 8 SO_LINGER is set to 0 and close(fd) runs, 9 tcp_close sends a RST. A note says the read canceled in step 7 never reached the kernel."
<text class="tb" x="295" y="30" text-anchor="middle">news comes in (read up)</text><text class="tb" x="565" y="30" text-anchor="middle">we hang up (read down)</text><text class="ts" x="14" y="85">your code</text><text class="ts" x="14" y="155">Kestrel</text><path class="lm" d="M14 115 H706" stroke-dasharray="2 5"/><text class="ts" x="14" y="225">System.Net.Http</text><path class="lm" d="M14 185 H706" stroke-dasharray="2 5"/><text class="ts" x="14" y="295">System.Net.Sockets</text><path class="lm" d="M14 255 H706" stroke-dasharray="2 5"/><text class="ts" x="14" y="365">System.Native (C)</text><path class="lm" d="M14 325 H706" stroke-dasharray="2 5"/><text class="ts" x="14" y="435">Linux kernel</text><path class="lm" d="M14 395 H706" stroke-dasharray="2 5"/><rect class="blu" x="180" y="410" width="230" height="40" rx="8"/><circle class="wht2" cx="200" cy="430" r="11"/><text class="tm" x="200" y="434" text-anchor="middle">1</text><text class="t" x="220" y="435">peer's FIN: EPOLLRDHUP</text><rect class="blu" x="180" y="340" width="230" height="40" rx="8"/><circle class="wht2" cx="200" cy="360" r="11"/><text class="tm" x="200" y="364" text-anchor="middle">2</text><text class="t" x="220" y="365">epoll_wait returns</text><rect class="blu" x="180" y="270" width="230" height="40" rx="8"/><circle class="wht2" cx="200" cy="290" r="11"/><text class="tm" x="200" y="294" text-anchor="middle">3</text><text class="t" x="220" y="295">recv returns 0 bytes</text><rect class="pch" x="180" y="130" width="230" height="40" rx="8"/><circle class="wht2" cx="200" cy="150" r="11"/><text class="tm" x="200" y="154" text-anchor="middle">4</text><text class="t" x="220" y="155">schedule Cancel()</text><rect class="a" x="180" y="60" width="230" height="40" rx="8"/><circle class="wht2" cx="200" cy="80" r="11"/><text class="tm" x="200" y="84" text-anchor="middle">5</text><text class="t" x="220" y="85">RequestAborted fires</text><path class="ln" d="M205 408 V384" marker-end="url(#sk-ah)"/><path class="ln" d="M205 338 V314" marker-end="url(#sk-ah)"/><path class="ln" d="M205 268 V174" marker-end="url(#sk-ah)"/><path class="ln" d="M205 128 V104" marker-end="url(#sk-ah)"/><rect class="pch" x="450" y="200" width="230" height="40" rx="8"/><circle class="wht2" cx="470" cy="220" r="11"/><text class="tm" x="470" y="224" text-anchor="middle">6</text><text class="t" x="490" y="225">Dispose() the connection</text><rect class="lav" x="450" y="270" width="230" height="40" rx="8"/><circle class="wht2" cx="470" cy="290" r="11"/><text class="tm" x="470" y="294" text-anchor="middle">7</text><text class="t" x="490" y="295">queued read: TryCancel</text><rect class="c" x="450" y="340" width="230" height="40" rx="8"/><circle class="wht2" cx="470" cy="360" r="11"/><text class="tm" x="470" y="364" text-anchor="middle">8</text><text class="t" x="490" y="365">SO_LINGER 0, close(fd)</text><rect class="a" x="450" y="410" width="230" height="40" rx="8"/><circle class="wht2" cx="470" cy="430" r="11"/><text class="tm" x="470" y="434" text-anchor="middle">9</text><text class="t" x="490" y="435">tcp_close sends RST</text><path class="la" d="M410 80 H565 V196" marker-end="url(#sk-aa)"/><text class="ts" x="575" y="150">same pool thread</text><path class="ln" d="M565 242 V266" marker-end="url(#sk-ah)"/><path class="ln" d="M565 312 V336" marker-end="url(#sk-ah)"/><path class="ln" d="M565 382 V406" marker-end="url(#sk-ah)"/><text class="hand" x="222" y="212">the read we cancel in 7</text><text class="hand" x="222" y="234">never reached the kernel</text><path class="la" d="M392 232 C420 240 430 270 446 284" marker-end="url(#sk-aa)"/><text class="t" x="180" y="482">&#8226; steps 1 to 4: Kestrel's socket</text><text class="t" x="180" y="506">&#8226; step 5: the CAS from section 2</text><text class="t" x="450" y="482">&#8226; steps 6 to 9: HttpClient's socket</text><text class="t" x="450" y="506">&#8226; step 9: the first packet we send</text>
```

Read the left column bottom up. The FIN lands in the kernel, the runtime's engine thread wakes from `epoll_wait`, and Kestrel's receive returns 0 bytes, which is how a socket says the other side is done. Kestrel schedules the cancel, and a pool thread runs the compare-and-swap from Fig. 2.

Now read the right column top down. `HttpClient`'s callback disposes the whole connection[^http], and closing the socket drains its queue of pending operations.

Here's the surprise in step 7. On Linux the runtime tried a non-blocking `recv`, got `EWOULDBLOCK`, and parked an operation object in a user-space queue to wait for epoll[^sockets]. **The read you cancel never reached the kernel, so canceling it is one more compare-and-swap.**

The kernel only gets involved at the close. Because an operation was just canceled, the runtime makes the close abortive: linger set to zero seconds, then `close(fd)`[^close]. Linux's `__tcp_close` sees the zero linger and sends a RST, since the connection was still established[^linux].

That RST costs you something. The service at the other end sees `ECONNRESET`, which is good, but the connection can never return to `HttpClient`'s pool, so the next request pays for a new TCP and TLS handshake.

| Step | Layer | What happens | Source |
|---|---|---|---|
| 1 | Kernel | The FIN arrives; `tcp_poll` reports `EPOLLRDHUP` | [tcp.c:562](https://github.com/torvalds/linux/blob/v6.12/net/ipv4/tcp.c#L562) |
| 2 | System.Native | `epoll_wait`, no timeout, edge-triggered registration, wakes | [pal_networking.c:3197](https://github.com/dotnet/runtime/blob/6edef1f331068bf5342d2dad85058af9c65339ef/src/native/libs/System.Native/pal_networking.c#L3197) |
| 3 | Sockets | The event loop completes Kestrel's pending receive | [SocketAsyncEngine.Unix.cs:220](https://github.com/dotnet/runtime/blob/6edef1f331068bf5342d2dad85058af9c65339ef/src/libraries/System.Net.Sockets/src/System/Net/Sockets/SocketAsyncEngine.Unix.cs#L220) |
| 4 | Kestrel | 0 bytes received: logged as FIN | [SocketConnection.cs:164](https://github.com/dotnet/aspnetcore/blob/d40dacad706119623fc75771ba6d0a0949685969/src/Servers/Kestrel/Transport.Sockets/src/Internal/SocketConnection.cs#L164-L168) |
| 4 | Kestrel | HTTP/1.1 aborts output, asks for `RequestAborted` | [Http1Connection.cs:100](https://github.com/dotnet/aspnetcore/blob/d40dacad706119623fc75771ba6d0a0949685969/src/Servers/Kestrel/Core/src/Internal/Http/Http1Connection.cs#L100-L105) |
| 4 | Kestrel | Schedules the cancel on the thread pool | [HttpProtocol.cs:508](https://github.com/dotnet/aspnetcore/blob/d40dacad706119623fc75771ba6d0a0949685969/src/Servers/Kestrel/Core/src/Internal/Http/HttpProtocol.cs#L506-L508) |
| 5 | Kestrel | `_abortedCts.Cancel()` on a pool thread | [HttpProtocol.cs:477](https://github.com/dotnet/aspnetcore/blob/d40dacad706119623fc75771ba6d0a0949685969/src/Servers/Kestrel/Core/src/Internal/Http/HttpProtocol.cs#L477) |
| 5 | CoreLib | CAS of `_state` from 0 to 1 | [CancellationTokenSource.cs:711](https://github.com/dotnet/runtime/blob/6edef1f331068bf5342d2dad85058af9c65339ef/src/libraries/System.Private.CoreLib/src/System/Threading/CancellationTokenSource.cs#L711) |
| 5 | CoreLib | Callbacks popped newest first, run on this thread | [CancellationTokenSource.cs:767](https://github.com/dotnet/runtime/blob/6edef1f331068bf5342d2dad85058af9c65339ef/src/libraries/System.Private.CoreLib/src/System/Threading/CancellationTokenSource.cs#L767-L814) |
| 6 | Http | `HttpClient`'s callback disposes the connection | [HttpConnection.cs:954](https://github.com/dotnet/runtime/blob/6edef1f331068bf5342d2dad85058af9c65339ef/src/libraries/System.Net.Http/src/System/Net/Http/SocketsHttpHandler/HttpConnection.cs#L954-L967) |
| 7 | Sockets | Close drains the queue, `TryCancel` on the pending read | [SocketAsyncContext.Unix.cs:1213](https://github.com/dotnet/runtime/blob/6edef1f331068bf5342d2dad85058af9c65339ef/src/libraries/System.Net.Sockets/src/System/Net/Sockets/SocketAsyncContext.Unix.cs#L1213-L1233) |
| 7 | Sockets | `TryCancel` is a CAS on the operation; no syscall | [SocketAsyncContext.Unix.cs:204](https://github.com/dotnet/runtime/blob/6edef1f331068bf5342d2dad85058af9c65339ef/src/libraries/System.Net.Sockets/src/System/Net/Sockets/SocketAsyncContext.Unix.cs#L204-L240) |
| 8 | Sockets | A canceled operation makes the close abortive | [SafeSocketHandle.cs:143](https://github.com/dotnet/runtime/blob/6edef1f331068bf5342d2dad85058af9c65339ef/src/libraries/System.Net.Sockets/src/System/Net/Sockets/SafeSocketHandle.cs#L143-L150) |
| 8 | Sockets | Abortive: linger of zero seconds | [SafeSocketHandle.Unix.cs:267](https://github.com/dotnet/runtime/blob/6edef1f331068bf5342d2dad85058af9c65339ef/src/libraries/System.Net.Sockets/src/System/Net/Sockets/SafeSocketHandle.Unix.cs#L267-L273) |
| 8 | System.Native | `setsockopt(SO_LINGER)`, then `close(fd)` | [pal_networking.c:1379](https://github.com/dotnet/runtime/blob/6edef1f331068bf5342d2dad85058af9c65339ef/src/native/libs/System.Native/pal_networking.c#L1379) |
| 9 | Kernel | `__tcp_close`: zero linger, so `disconnect` | [tcp.c:3095](https://github.com/torvalds/linux/blob/v6.12/net/ipv4/tcp.c#L3095-L3098) |
| 9 | Kernel | `tcp_disconnect` sends the RST, sets `ECONNRESET` | [tcp.c:3286](https://github.com/torvalds/linux/blob/v6.12/net/ipv4/tcp.c#L3286-L3288) |

## Try it

Here's the endpoint's report builder with all of it in place: a child source for the deadline, the push path through `HttpClient`, the poll path in the loop, and a `using` so the child leaves the parent's registry.

```csharp
public async Task<Report> BuildAsync(Guid id, CancellationToken ct)
{
    using var linked = CancellationTokenSource.CreateLinkedTokenSource(ct);
    linked.CancelAfter(TimeSpan.FromSeconds(2));   // our own deadline

    // push: HttpClient registers a callback that disposes the connection
    var rows = await _http.GetFromJsonAsync<Row[]>($"/rows/{id}", linked.Token);

    var report = new Report();
    foreach (var row in rows!)
    {
        linked.Token.ThrowIfCancellationRequested();   // poll: one flag read
        report.Add(Score(row));
    }
    return report;
}   // using: unregisters from ct, so long-lived parents don't keep it
```

To watch the RST yourself, run a service like this on Linux, call it with a slow upstream, close the client mid-request, and watch the upstream socket in another terminal:

```zsh
sudo tcpdump -ni any 'tcp[tcpflags] & tcp-rst != 0'
sudo strace -f -e trace=setsockopt,close -p "$(pgrep -f YourApp)"
```

<details>
<summary>Limits</summary>

- Every step is read from source pinned to dotnet/runtime `release/10.0` (6edef1f), dotnet/aspnetcore `release/10.0` (d40daca) and Linux v6.12. Line numbers move between versions; on the runtime's main branch the Unix socket engine has already moved into CoreLib.
- The commands under Try it are not run for this post: the build workspace could not install a .NET SDK. The RST follows from the code paths linked above, not from a capture.
- The 8.64 million nodes a day is arithmetic (100 requests a second for 86,400 seconds), not a measurement of memory.
- Windows is out of scope.

</details>

[^cts]: dotnet/runtime, [CancellationTokenSource.cs](https://github.com/dotnet/runtime/blob/6edef1f331068bf5342d2dad85058af9c65339ef/src/libraries/System.Private.CoreLib/src/System/Threading/CancellationTokenSource.cs#L702-L740), .NET 10.
[^kestrel]: dotnet/aspnetcore, [HttpProtocol.cs, CancelRequestAbortedToken](https://github.com/dotnet/aspnetcore/blob/d40dacad706119623fc75771ba6d0a0949685969/src/Servers/Kestrel/Core/src/Internal/Http/HttpProtocol.cs#L485-L510), ASP.NET Core 10.
[^http]: dotnet/runtime, [HttpConnection.cs, RegisterCancellation](https://github.com/dotnet/runtime/blob/6edef1f331068bf5342d2dad85058af9c65339ef/src/libraries/System.Net.Http/src/System/Net/Http/SocketsHttpHandler/HttpConnection.cs#L954-L967), .NET 10.
[^sockets]: dotnet/runtime, [SocketAsyncContext.Unix.cs, design notes](https://github.com/dotnet/runtime/blob/6edef1f331068bf5342d2dad85058af9c65339ef/src/libraries/System.Net.Sockets/src/System/Net/Sockets/SocketAsyncContext.Unix.cs#L18-L33), .NET 10.
[^close]: dotnet/runtime, [SafeSocketHandle.cs](https://github.com/dotnet/runtime/blob/6edef1f331068bf5342d2dad85058af9c65339ef/src/libraries/System.Net.Sockets/src/System/Net/Sockets/SafeSocketHandle.cs#L143-L150) and [SafeSocketHandle.Unix.cs](https://github.com/dotnet/runtime/blob/6edef1f331068bf5342d2dad85058af9c65339ef/src/libraries/System.Net.Sockets/src/System/Net/Sockets/SafeSocketHandle.Unix.cs#L262-L290), .NET 10.
[^linux]: Linux, [net/ipv4/tcp.c, __tcp_close and tcp_disconnect](https://github.com/torvalds/linux/blob/v6.12/net/ipv4/tcp.c#L3086-L3098), v6.12.
