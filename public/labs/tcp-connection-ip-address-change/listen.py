"""listen.py <seconds> [--as-plane]: the enemy radio. It overhears one of the plane's packets, sends the base the
next one from its own address with the right ports and sequence number, and prints what comes back.
--as-plane: send nothing; the directory was told the plane is here, so just read and acknowledge as the plane."""
import os, re, socket, struct, sys, time
T0 = float(os.environ["T0"]); liar = "--as-plane" in sys.argv; me, base = "10.0.7.7" if liar else "10.0.3.3", "10.0.9.9"; A = socket.inet_aton
def say(*a): print(f"{time.time()-T0:5.1f}s enemy ", *a, flush=True)
heard = re.findall(r"42000 > 10\.0\.9\.9\.7000: Flags \[P?\.\],(?: cksum.*?,)? (?:seq [\d:]+, )?ack (\d+), win \d+.*?TS val (\d+) ecr (\d+)", open("raw/air.txt").read())
seq = re.findall(r"42000 > 10\.0\.9\.9\.7000: Flags \[P\.\], .*?seq \d+:(\d+)", open("raw/air.txt").read())
ack, tv, te = map(int, heard[-1]); seq = int(seq[-1])
def csum(b):
    b += b"\0" * (len(b) % 2); s = sum(struct.unpack(f"!{len(b)//2}H", b))
    while s >> 16: s = (s & 0xffff) + (s >> 16)
    return ~s & 0xffff
def segment(ack, tv, te):
    t = lambda c: struct.pack("!HHIIBBHHH", 42000, 7000, seq, ack, 8 << 4, 0x10, 501, c, 0) + b"\x01\x01\x08\x0a" + struct.pack("!II", tv, te)
    return t(csum(A(me) + A(base) + struct.pack("!BBH", 0, 6, 32) + t(0)))
s = socket.socket(socket.AF_INET, socket.SOCK_RAW, socket.IPPROTO_TCP); s.bind((me, 0)); s.settimeout(.2)
if not liar: s.sendto(segment(ack, tv + 50, te), (base, 0)); say("sends one packet from", me)
end = time.time() + float(sys.argv[1])
while time.time() < end:
    try: b = s.recv(2000)
    except TimeoutError: continue
    t = b[(b[0] & 15) * 4:]; data = t[(t[12] >> 4) * 4:]
    if t[13] & 4: say("gets a reset"); break
    if data:
        say("reads", data.decode().strip().replace("\n", " | ")); sq, = struct.unpack("!I", t[4:8]); v, = struct.unpack("!I", t[(24):(28)])
        s.sendto(segment(sq + len(data), tv + 50 + int((time.time() - T0) * 10), v), (base, 0))
