"""inject.py: send the phone's next TCP segment by hand and watch what the server does with it.

usage: inject.py <from-ip> <pseudo-header-ip> <src-port> <seq> <ack> <tsval> <tsecr> <text> [--unchecked]
  from-ip            source address in the IP header (where the phone is now)
  pseudo-header-ip   source address fed into the TCP checksum (where the sender's TCP thinks it is)
  --unchecked        hand the packet over marked "checksum already dealt with", so the receiving
                     kernel never looks at the pseudo header. This is TCP with the blunder deleted.
"""
import socket, struct, sys
src, pseudo, sport, seq, ack, tsval, tsecr, text = sys.argv[1:9]; unchecked = "--unchecked" in sys.argv
dst, dport = "10.0.9.9", 7000; data = text.encode() + b"\n"; A = socket.inet_aton
def csum(b):
    b += b"\0" * (len(b) % 2); s = sum(struct.unpack(f"!{len(b)//2}H", b))
    while s >> 16: s = (s & 0xffff) + (s >> 16)
    return s
opts = b"\x01\x01\x08\x0a" + struct.pack("!II", int(tsval), int(tsecr))
tcp = lambda c: struct.pack("!HHIIBBHHH", int(sport), dport, int(seq), int(ack), 8 << 4, 0x18, 501, c, 0) + opts + data
ph = A(pseudo) + A(dst) + struct.pack("!BBH", 0, 6, len(tcp(0)))
c = ~csum(ph + tcp(0)) & 0xffff
if unchecked: c = csum(ph)                      # partial sum only; the kernel is told not to verify
ip = struct.pack("!BBHHHBBH", 0x45, 0, 20 + len(tcp(0)), 1, 0x4000, 64, 6, 0) + A(src) + A(dst)
ip = ip[:10] + struct.pack("!H", ~csum(ip) & 0xffff) + ip[12:]
dev = "r-srv"; mac = lambda m: bytes.fromhex(m.replace(":", ""))
smac = mac(open(f"/sys/class/net/{dev}/address").read().strip()); dmac = mac(open("raw/server-mac").read().strip())
frame = dmac + smac + b"\x08\x00" + ip + tcp(c)
s = socket.socket(socket.AF_PACKET, socket.SOCK_RAW); s.bind((dev, 0))
if unchecked:
    s.setsockopt(263, 15, 1)                    # SOL_PACKET, PACKET_VNET_HDR
    frame = struct.pack("=BBHHHH", 1, 0, 0, 0, 34, 16) + frame   # NEEDS_CSUM, csum_start 34, offset 16
s.send(frame); print(f"sent {data!r} from {src}, checksum made for {pseudo}{', receiver told not to check' if unchecked else ''}")
