---
title: 'Why Your TCP Connection Dies When You Change Networks'
description: 'What a TCP connection does when your IP address changes: the pseudo header Vint Cerf regrets, the 4-tuple, and how QUIC connection migration works.'
standfirst: 'Vint Cerf regrets 12 bytes in TCP that tie every connection to an IP address. Here is what happens when you take them out.'
hook:
  stat: '1 packet'
  caption: 'steals a connection that has a name and no proof'
date: '2026-12-26'
topic: systems
series: under-the-hood
tags: [tcp, quic, networking, connection-migration]
---

The 12 bytes are on the switch below. Leave the Wi-Fi with them in, then deleted. Does your phone's connection survive?

<div data-lab="netmove" data-mode="delete"></div>

It dies both ways. With the bytes in, the server says nothing. With them gone, it hangs up on you.

The switch comes from a podcast published on 21 December 2026. The host asked Vint Cerf, co-creator of TCP/IP, what he would change about the design. One thing, he said, was "a really big blunder"[^cerf]:

> When we split the IP from TCP, I introduced a pseudo-header in the TCP protocol which bound the TCP to the IP addresses. That was a mistake.

A phone that joins another network gets another address, and its old connections break. Cerf wishes he had given each connection an identifier of its own, "independent of the underlying IP address space". So why doesn't deleting the thing he regrets save you?

## What the 12 bytes do

Every TCP packet carries a checksum, a sum the receiver redoes to spot damage. Before adding up the packet, TCP adds in 12 bytes that it never sends: both IP addresses, the protocol number, the length and a zero. That's the pseudo header. The 1981 standard says it "gives the TCP protection against misrouted segments"[^rfc793].

If the sums disagree, the receiver drops the packet without a word. That explains the silence.

For the hang-up, here is the switch run for real on Linux. A phone at 10.0.1.2 opens a connection, then moves to 10.0.2.2. Its next packet is made by hand and sent four ways, with the same ports and sequence numbers each time.

| Sent from | Checksum for | Server says |
|---|---|---|
| new address | old address | nothing |
| new address | new address | reset |
| new address | not checked | reset |
| old address | old address | accepted |

A reset is TCP for "I have no such connection". Row three is the blunder deleted: the server's kernel was told to skip the check, and the reset came anyway. So the pseudo header decides how your connection dies, and has no say in whether it does.

## The server finds you by address

A busy server holds thousands of connections. For each packet that arrives, it has to work out whose it is, and it does that with four numbers: your address, your port, its address and its port.

```fig title="The server looks for a row with your new address, and there isn't one" alt="Two panels. On Wi-Fi: a packet from 10.0.1.2 port 42000 matches the server's table row 10.0.1.2 port 42000, your connection. On 5G: the same phone's packet comes from 10.0.2.2 port 42000, the table still holds only the 10.0.1.2 row, and the arrow between them is marked lost: no match, reset."
panel on Wi-Fi
row
p1: peer "packet from\n10.0.1.2:42000"
row
t1: box "server's table\n10.0.1.2:42000 = you" accent
p1 -> t1 "match"
panel on 5G
row
p2: peer "packet from\n10.0.2.2:42000"
row
t2: box "server's table\n10.0.1.2:42000 = you"
p2 -> t2 "no match" lost
```

That habit is older than the pseudo header. The 1974 spec that Cerf wrote with Yogen Dalal and Carl Sunshine, when TCP and IP were still one protocol, says a connection "is uniquely identified by the &lt;local socket, foreign socket&gt; address pair", and a socket there includes the machine's address[^rfc675]. The pseudo header copied a decision that had already been made.

It looked thrifty, too. The addresses travel in the IP header anyway, so TCP could lean on them and skip an identifier of its own. "I was patting myself on the back for having saved bits," Cerf says.

John Day, who wrote *Patterns in Network Architecture*, made this argument in 2023: delete the pseudo header and "the checksum would not fail but the situation would be worse"[^day]. Row three agrees with him about the checksum. For "worse", wait for the stranger.

## Tell the server one thing

Cerf puts the rest of the problem in plain words: "the other guy doesn't know that you changed your IP address". He really doesn't. With ordinary programs at both ends, still sending, each side took more than 15 minutes to give up on the other.

So tell the other guy.

Here both machines get one fact, as a pair of firewall rules each: 10.0.1.2 now lives at 10.0.2.2. Packets travel under the new address, and each TCP keeps seeing the old one. The phone moved at 3 seconds, and the rules went in about four seconds later.

```text
   2.5s phone read got line 6
   7.5s phone read got line 7
   7.5s phone read got line 8
   7.6s phone read got line 9 | got line 10 | got line 11 | ... | got line 16
   8.0s phone read got line 17
```

The same connection carries on, and everything written during the gap arrives. TCP wasn't changed, and the pseudo header is still there, adding up correctly, because both ends agree on the old address.

Carl Sunshine and Jon Postel proposed keeping a table like this for mobile machines in March 1980[^ien135]. It works, with one catch: whoever can write in the table decides where your packets go.

## Give the connection a name

Cerf's own fix needs no table of moves. Each connection gets an ID, every packet carries it, and the server answers whichever address last used it. As a toy it fits in a page of Python, and here it is to play with. Pick **ID**, leave the Wi-Fi, then let the stranger try.

<div data-lab="netmove" data-mode="name"></div>

The move works. Then this happens, trimmed from the real run:

```text
  3.1s phone    says hello from its new address
  3.1s server   now sends to 10.0.2.2
  5.7s phone    reads 'private line 12'
  6.0s server   now sends to 10.0.3.3
  6.0s stranger sends the ID it overheard
  6.2s stranger reads 'private line 13'
```

One packet from someone who overheard the ID, and the rest of your stream goes to them. TCP never had this hole, because its replies go to the address in the table and nowhere else.

**The address was the connection's name, and it was also the server's evidence that the connection was yours.** It was weak evidence, since anyone can write a false address on a packet. But take it out and something has to replace it.

## A name and a proof

The toy's second version signs each hello with a key that only the phone and the server hold. The phone's move still works. The stranger gets this:

```text
  6.0s server   ignores 10.0.3.3 right ID, bad proof
  6.0s server   ignores 10.0.3.3 right ID, good proof, already used
```

The second line is the stranger replaying the phone's real packet, byte for byte. A counter under the signature catches it.

QUIC, the protocol under HTTP/3, does both halves properly: a connection ID, plus encryption that both ends set up at the start[^rfc9000]. Here is the same move over aioquic, a Python QUIC library, with nothing in the program about moving. Not one line was lost.

```fig title="Same ID, new address: the server believes the one who holds the keys" alt="Two panels. You, after the move: a packet from 10.0.2.2 with ID 0c65, sealed with your keys, reaches the server, which can open it and carries on. A stranger: a packet from 10.0.3.3 with the same ID 0c65 but no keys, and the arrow to the server is marked lost, because the server can't open it and drops it."
panel you, after the move
row
p1: peer "from 10.0.2.2\nID 0c65, your keys"
row
s1: box "server opens it\nand carries on" accent
p1 -> s1
panel a stranger
row
p2: peer "from 10.0.3.3\nID 0c65, no keys"
row
s2: box "server can't open it\nand drops it"
p2 -> s2 lost
```

The server doesn't take the new address on trust either. It sends a challenge there and waits for the answer, as the QUIC standard requires. In this run the answer took a millisecond, and the stranger's forged packet was dropped because it wouldn't decrypt.

Could TCP have had this from the start? The ID, yes. The proof is harder. Cerf says in the same interview that in those years "there were no good ways of doing key distribution that scaled very well". David Reed, who also worked on the split, remembers a complete encryption design that was "blocked by NSA from being deployed"[^reed]. By either account no proof shipped, and an ID without one hands your connection to whoever overhears it.

## Does it work outside the lab?

About half the time. In May 2024 two researchers opened QUIC connections to servers across the internet, then switched to a new source port as if they had moved. Among IPv4 servers reached by name, 52% of the connections survived, and Cloudflare's and Google's didn't seem to support it[^wild].

The scan couldn't say why the rest failed. The authors list load balancers among the suspects: a box in front of the servers that still picks one by your address brings the old problem back.

TCP got the fix too. Multipath TCP gives a connection a token, and a new address has to sign for it[^rfc8684]. In the same lab it survives the move with a 0.9 second gap, but both ends have to speak it.

## The plane

In the interview Cerf explains how he missed it. Radios could already move around inside one packet radio network, so mobility looked solved. "I had not thought about the possibility that you would move from one mobile radio network to a different one," he says.

The split was on paper by June 1978[^index]. On 31 August 1979 Cerf wrote a four-page memo about aircraft carrying packet radios[^ien110]. A plane flies out of reach of one ground network and into another, and its address "would need to change as it moves from one net to the next". Treating each ground network as separate, he writes, "rapidly unravels into a classical can of worms".

The same memo spells out that a TCP connection is identified by addresses and ports. For machines attached to two networks, it says recovery belongs in "mechanisms above the TCP/internet layer, not within them". The standard that fixed TCP in place came two years later, with the four numbers still in it.

QUIC became a standard in 2021, and it lives where the memo pointed: above the internet layer, in the application.

Your phone is the plane. Walk out of the house tonight with a download running, and somewhere a server has a row in a table for it. If the row says where you were, the download is over. If it says who you are, it carries on.

<details>
<summary>Run it yourself, and what this doesn't show</summary>

The lab needs Linux and root. It runs inside throwaway network namespaces and leaves your own network alone.

```zsh
git clone --depth 1 https://github.com/samadeep/samadeep.github.io
cd samadeep.github.io/public/labs/tcp-connection-ip-address-change
sudo ./lab.sh delete        # the table, plus one packet from the stranger
sudo ./lab.sh tell          # two firewall rules at each end
sudo ./lab.sh id            # the toy with an ID; add --proof for the signed one
sudo ./lab.sh quic          # needs: pip install aioquic
sudo ./lab.sh mptcp
sudo ./lab.sh giveup        # who notices the move, and when: about 16 minutes
```

- **The hand-made packets.** An ordinary Linux program never gets as far as row one. Its connection stays tied to the old address, and in a 20 second run after the move not one packet left the phone.
- **The lab network** is one machine with no loss and almost no delay. Real handovers take longer, and no real phone was tested.
- **The toy** starts with its key already shared. Sharing a key safely is most of the work, and QUIC uses TLS for it.
- **An attacker on the path** can still move a QUIC connection for a moment by forwarding a genuine packet before the original arrives. The standard describes this and how the server recovers.
- **Both ends moving at once** breaks all of these. Cerf says so in the interview, and the 1980 proposal needed a shared directory for that case.
- **The 1974 to 1980 documents** were read as text. The 1978 specs exist only as scans, so the split's date comes from the index of notes, not from reading them.

</details>

[^cerf]: Ryan Peterman, [Internet Co-Creator: What He'd Change, Agent Swarms, Interplanetary Networks](https://www.developing.dev/p/e080-vint-cerf), The Peterman Pod, 21 December 2026. The blunder is at 06:26, key distribution at 00:47.
[^rfc793]: Jon Postel (ed.), [Transmission Control Protocol, RFC 793](https://www.rfc-editor.org/rfc/rfc793), September 1981, section 3.1 on the checksum, 2.7 on what identifies a connection.
[^rfc675]: Vint Cerf, Yogen Dalal and Carl Sunshine, [Specification of Internet Transmission Control Program, RFC 675](https://www.rfc-editor.org/rfc/rfc675), December 1974, sections 1 and 2.2.
[^day]: John Day, [Why removing the TCP pseudo-header doesn't help mobility](https://pouzinsociety.org/why-removing-the-tcp-pseudo-header-doesnt-help-mobility-by-john-day/), Pouzin Society, 2023.
[^ien135]: Carl Sunshine and Jon Postel, [Addressing Mobile Hosts in the ARPA Internet Environment, IEN 135](https://www.rfc-editor.org/ien/ien135.txt), March 1980.
[^rfc9000]: Jana Iyengar and Martin Thomson (eds.), [QUIC: A UDP-Based Multiplexed and Secure Transport, RFC 9000](https://www.rfc-editor.org/rfc/rfc9000), May 2021, sections 5.1, 8.2 and 9.
[^reed]: David P. Reed, [purpose of pseudo header in TCP checksum](https://www.postel.org/pipermail/end2end-interest/2005-February/004616.html), end2end-interest mailing list, 15 February 2005.
[^wild]: Aurélien Buchet and Cristel Pelsser, [An Analysis of QUIC Connection Migration in the Wild](https://arxiv.org/abs/2410.06066), ACM SIGCOMM Computer Communication Review, 2025. 119,779 of 230,889 successful IPv4 handshakes with a server name.
[^rfc8684]: Alan Ford et al., [TCP Extensions for Multipath Operation with Multiple Addresses, RFC 8684](https://www.rfc-editor.org/rfc/rfc8684), March 2020, section 3.2.
[^index]: [Internet Experiment Note index](https://www.rfc-editor.org/ien/ien-index.html), RFC Editor. IEN 40 and 41, the separate TCP and IP version 4 specs, are dated June 1978.
[^ien110]: Vint Cerf, [Internet Addressing and Naming in a Tactical Environment, IEN 110](https://www.rfc-editor.org/ien/ien110.txt), 31 August 1979.
