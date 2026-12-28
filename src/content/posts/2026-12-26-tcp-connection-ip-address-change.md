---
title: 'The Plane That Broke TCP'
description: 'Why a TCP connection dies when your IP address changes, the fix proposed in 1979, what happens when you run it, and how QUIC connection migration works.'
standfirst: 'In 1979 a room in London wrote down a fix for connections that die when you move. It works, until an enemy sends one packet.'
hook:
  stat: '1 packet'
  caption: "is all the enemy needs to take the plane's orders"
date: '2026-12-26'
topic: systems
series: under-the-hood
tags: [tcp, quic, networking, connection-migration]
---

London, September 1979. You're helping to build the internet, and today's problem is a plane. It takes its orders by radio, and halfway through the flight its address will change. How do you keep it connected?

<div data-lab="flight"></div>

The plane is about to leave one ground network for another, and every plan on that list is real. One was already TCP's rule, and the other three were written down within a year by people worrying about exactly this plane. The outcomes are real too: each one comes from flying the plan on Linux.

If you picked "Forget the address", somebody in that room was thinking what you were thinking.

## The van that made it look solved

Two years earlier, on 22 November 1977, a silver van drove around the San Francisco Bay Area sending data by radio. The packets crossed three kinds of network and went by way of England and Sweden to reach a computer in Los Angeles[^van]. The van kept moving and the data kept flowing.

Vint Cerf had designed the protocol underneath with Bob Kahn. Looking back in an interview in December 2026, he said the radio network's success fooled him[^cerf]. He thought "we had solved the mobility problem because you could move around in the packet radio net and everything worked".

But the van never left its own radio network, so its address never changed.

## Then a major mentioned planes

Major L. Druffel worked with Cerf at DARPA, the defence research agency paying for all this. The major had a different vehicle in mind: aircraft carrying radios that reach 200 to 300 miles, talking to stations on the ground.

A plane that fast flies out of one ground network and into the next. On 31 August 1979 Cerf put the problem in a four-page memo. Give each ground network its own addresses, he wrote, and the design "rapidly unravels into a classical can of worms, since the internet address of the airborne packet radio would need to change as it moves from one net to the next"[^ien110].

Here's the worm. The base keeps a list of its open calls, and it finds each one by four numbers: an address and a port for either end.

```fig title="The base looks for a call from the new address, and there isn't one" alt="Two panels. Over net A: a packet from the plane at 10.0.1.2 port 42000 matches the base's list, 10.0.1.2 port 42000 is the plane. Over net B: the same plane's packet comes from 10.0.2.2 port 42000, the list still holds only 10.0.1.2, and the arrow between them is marked lost: no match."
panel over net A
row
p1: peer "packet from\n10.0.1.2:42000"
row
t1: box "base's list\n10.0.1.2:42000 = plane" accent
p1 -> t1 "match"
panel over net B
row
p2: peer "packet from\n10.0.2.2:42000"
row
t2: box "base's list\n10.0.1.2:42000 = plane"
p2 -> t2 "no match" lost
```

Same plane, same call, new address. The base has never heard of it, so it hangs up.

TCP leans on the address in a second place. It mixes both addresses into the checksum that guards every packet, and Cerf now calls that choice "a really big blunder". You'd think deleting it would save the plane. It doesn't: with the base's kernel told to skip that check, the base still looks at its list, finds nobody, and hangs up.

## What the room wrote down

Ten days after the memo, the internet group met at University College London. Cerf put the flying radio on the table, and Jon Postel's notes record this[^ien121]:

> Another proposal is to drop the requirement that connection be identified by the total address. By using only the pair of ports to identify a connection one could accept as a continuation of a conversation messages from a different host if it had the same pair of ports (and the expected sequence number).

In other words: stop asking where the caller is, and ask which call this is. The notes don't say whose idea it was, and they record no decision.

So let's fly it, 47 years late. The TCP in this run is the one that ships with Linux. A few firewall rules in front of the base ignore the address and remember where each call was last heard from.

```text
  2.8s plane  reads order 6
  3.0s plane  crosses into net B
  3.5s plane  checks in: still here
  3.5s plane  reads order 7
  3.8s plane  reads order 8
```

It works. The same connection carries on and not one order is lost.

Before you read on: this is radio, so anyone in range has heard every packet. You're the enemy. What do you send?

```text
  4.8s plane  reads order 10
  5.1s enemy  sends one packet from 10.0.3.3
  5.3s enemy  reads order 11
  5.8s enemy  reads order 12
  6.3s enemy  reads order 13
```

One packet, with the port numbers and the sequence number you overheard. To the base it looks like the plane crossing into yet another network. The orders now go to you, and the plane hears nothing.

**The address was the name of the call, and it was also the only evidence of who was calling.** It was weak evidence, because anyone can write a false address on a packet. But under the old rule the base only ever answers the address on its list, and the enemy's packet gets hung up on. The London plan threw out the evidence along with the name.

## Two more plans, two prices

Carl Sunshine and Jon Postel tried next, in March 1980. Give the plane a permanent address, let it report each move to a directory, and have the base look it up[^ien135]. TCP never notices a thing.

In the run, four orders arrive in a lump after the crossing, while the base finds out where the plane went. The enemy doesn't even need to overhear anything. It tells the directory "the plane is here", and the orders follow. The memo doesn't say how the directory would know who was reporting.

Radia Perlman saw a different hole. A plane crosses so quickly, Perlman wrote in June 1980, that by the time the base gets its answer "the airplane PR has very likely changed nets"[^ien146]. So don't look. Send every packet to both ground networks and let one copy miss.

It's the best of the four. With the plane zigzagging between networks every second, all 20 orders got through, the slowest about a second late. The price is the radio: 27 packets left the base and 54 went on the air. Perlman's memo says the plan assumes "there are only 2 ground nets".

| Plan | Crossing | Enemy | Price |
|---|---|---|---|
| Leave TCP alone | cut off | hung up on | the plane |
| Forget the address | fine | takes the call | the orders |
| Ask a directory | a pause | takes the call | someone to check reports |
| Send to both nets | fine | hung up on | twice the radio traffic |

## What shipped

In September 1981 TCP became a standard. A connection is still found by both addresses and both ports, and the checksum still has the addresses mixed in[^rfc793]. The London proposal isn't in it.

What it lacked was a lock. If the plane and the base shared a secret, the base could check who was calling without caring from where. Sharing secrets between machines that have never met was the hard part: in those years, Cerf says, "there were no good ways of doing key distribution that scaled very well".

The planes did fly. Cerf had packet radios put in Strategic Air Command aircraft, in 1982 as he remembers it, to stitch together a network that had been broken into pieces on purpose[^sac]. Barbara Denny, who worked on those experiments, says the plane "functioned as a repeater", passing other people's packets along[^denny]. That's a different job from being the one on the call.

## The plane is in your pocket

Walk out of your front door with a download running. Your phone leaves the Wi-Fi, joins the mobile network and gets a new address. You're the plane, and most of the internet still plays by the 1981 rule.

QUIC, the protocol under HTTP/3, finally has both halves[^rfc9000]. Every connection has a name of its own, and every packet is locked with a key the two ends agree at the start. Cerf's version of what it says when you move: "I've changed my IP address, but I'm the same guy."

```fig title="The name says which call, the lock says who is calling" alt="Two panels. The plane, over net B: a packet from the new address 10.0.2.2 with call name f35d and locked with the shared key reaches the base, which unlocks it and carries on. The enemy: a packet from 10.0.3.3 with the same call name f35d but no key, and the arrow to the base is marked lost, because the base can't unlock it and drops it."
panel the plane, over net B
row
p1: peer "from 10.0.2.2\ncall f35d, locked"
row
s1: box "base unlocks it\nand carries on" accent
p1 -> s1
panel the enemy
row
p2: peer "from 10.0.3.3\ncall f35d, no key"
row
s2: box "base can't unlock it\nand drops it"
p2 -> s2 lost
```

On the same flight, with a QUIC library in place of TCP, all 16 lines arrived on time. The enemy sent two packets carrying the right name. The forged one wouldn't unlock, and the copied one had been used already, so the base ignored both.

That's the button you were missing in London. Try it.

<div data-lab="flight" data-all></div>

It isn't everywhere yet. In May 2024 two researchers opened QUIC connections to servers across the internet and then pretended to move. Among servers reached by name over IPv4, 52% of the connections survived[^wild].

Somebody in London had half the answer in September 1979: ask which call this is, not where it's coming from. The other half was being able to prove it.

So the next time you leave home with something still loading, watch it. If it carries on, the plane made it across. If it stalls, somewhere a server is still looking for you at your old address.

<details>
<summary>Fly it yourself, and what this doesn't show</summary>

The lab needs Linux and root. It runs inside throwaway network namespaces and leaves your own network alone.

```zsh
git clone --depth 1 https://github.com/samadeep/samadeep.github.io
cd samadeep.github.io/public/labs/tcp-connection-ip-address-change
sudo ./lab.sh ports --today     # leave TCP alone
sudo ./lab.sh ports             # London, 1979, with the enemy listening
sudo ./lab.sh lookup --enemy    # the directory; --zigzag crosses every second
sudo ./lab.sh both --zigzag     # a copy to both nets; --enemy lets it try
sudo ./lab.sh quic              # needs: pip install aioquic
sudo ./lab.sh delete            # the checksum, with and without the addresses
```

- **The plans are reconstructions.** The 1979 proposal is two sentences in meeting notes, and the 1980 ones are memos. The firewall rules follow what the words say and leave out details the authors might have added. Mine match on ports alone and leave the sequence number to TCP, and the enemy sends the right one.
- **The game squeezes each run** into 12 orders. The raw output is in the lab's `results` folder.
- **The directory's delay** of 1.5 seconds was picked for the lab, not taken from the memo.
- **No radio was used.** Everything is one machine with no loss and almost no delay.
- **Under any plan without a key,** an enemy who forges the plane's address as well can slip a line of its own into the call. The base's answers still go to the plane.
- **With QUIC,** an attacker sitting on the path can move a connection for a moment by delivering a genuine packet first. The standard describes this and how the server recovers.
- **TCP has a version of the fix.** In Multipath TCP a new address has to sign for the connection[^rfc8684]. On the same flight it survived with a 0.9 second gap, but both ends have to speak it.
- **The interview** was read as a transcript, and the dates of the aircraft tests come from people's memories: Cerf says 1982, Denny the mid 1980s.

</details>

[^van]: Marc Weber, [Born in a Van: Happy 40th Birthday to the Internet!](https://computerhistory.org/blog/born-in-a-van-happy-40th-birthday-to-the-internet/), Computer History Museum, 22 November 2017.
[^cerf]: Ryan Peterman, [Internet Co-Creator: What He'd Change, Agent Swarms, Interplanetary Networks](https://www.developing.dev/p/e080-vint-cerf), The Peterman Pod, 21 December 2026. Mobility is at 07:02, the blunder at 06:26, key distribution at 00:47.
[^ien110]: Vint Cerf, [Internet Addressing and Naming in a Tactical Environment, IEN 110](https://www.rfc-editor.org/ien/ien110.txt), 31 August 1979.
[^ien121]: Jon Postel, [Internet Meeting Notes, 10 to 13 September 1979, IEN 121](https://www.rfc-editor.org/ien/ien121.txt), 25 October 1979, section XIII.
[^ien135]: Carl Sunshine and Jon Postel, [Addressing Mobile Hosts in the ARPA Internet Environment, IEN 135](https://www.rfc-editor.org/ien/ien135.txt), March 1980.
[^ien146]: Radia Perlman, [Flying Packet Radios and Network Partitions, IEN 146](https://www.rfc-editor.org/ien/ien146.txt), June 1980, sections X and XI.
[^rfc793]: Jon Postel (ed.), [Transmission Control Protocol, RFC 793](https://www.rfc-editor.org/rfc/rfc793), September 1981, sections 2.7 and 3.1.
[^sac]: Vint Cerf, quoted in [an internet-history list thread](https://elists.isoc.org/pipermail/internet-history/2019-February/005049.html), February 2019.
[^denny]: Barbara Denny, quoted in [an internet-history list thread on the reconstitution protocol](https://elists.isoc.org/pipermail/internet-history/2025-August/010771.html), August 2025.
[^rfc9000]: Jana Iyengar and Martin Thomson (eds.), [QUIC: A UDP-Based Multiplexed and Secure Transport, RFC 9000](https://www.rfc-editor.org/rfc/rfc9000), May 2021, sections 5.1 and 9.
[^wild]: Aurélien Buchet and Cristel Pelsser, [An Analysis of QUIC Connection Migration in the Wild](https://arxiv.org/abs/2410.06066), ACM SIGCOMM Computer Communication Review, 2025. 119,779 of 230,889 successful IPv4 handshakes with a server name.
[^rfc8684]: Alan Ford et al., [TCP Extensions for Multipath Operation with Multiple Addresses, RFC 8684](https://www.rfc-editor.org/rfc/rfc8684), March 2020, section 3.2.
