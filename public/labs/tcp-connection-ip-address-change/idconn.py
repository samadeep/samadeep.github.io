"""idconn.py server|phone|stranger [--proof]: the fix, as a toy. A connection is an 8-byte ID, not an address.

The server streams numbered lines to whichever address last spoke for the ID. With --proof it also
wants a counter and an HMAC over it, made with a key only the phone and the server hold.
(The toy starts with the key already shared. Getting there safely is the hard part, and is what TLS does in QUIC.)
"""
import hashlib, hmac, json, os, socket, sys, time
SRV = ("10.0.9.9", 7001); ID = bytes.fromhex("c0ffee0012345678"); KEY = b"known to phone and server only"
PROOF = "--proof" in sys.argv; T0 = float(os.environ.get("T0", time.time()))
def say(*a): print(f"{time.time()-T0:5.1f}s {sys.argv[1]:8}", *a, flush=True)
def packet(n, key=KEY): b = ID + n.to_bytes(4, "big"); return b + (hmac.digest(key, b, "sha256")[:16] if PROOF else b"")
s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
def listen(until):
    s.settimeout(.2)
    while time.time() - T0 < until:
        try: say("reads", repr(s.recv(200).decode()))
        except (TimeoutError, OSError): pass
if sys.argv[1] == "server":
    s.bind(SRV); s.settimeout(.02); conns = {ID: {"addr": None, "seen": -1}}; n = 0; nxt = 0
    while time.time() - T0 < 9:
        try:
            b, src = s.recvfrom(200); c = conns.get(b[:8]); k = int.from_bytes(b[8:12], "big")
            if not c: continue
            if PROOF and not hmac.compare_digest(b[12:], hmac.digest(KEY, b[:12], "sha256")[:16]): say("ignores", src[0], "right ID, bad proof"); continue
            if PROOF and k <= c["seen"]: say("ignores", src[0], "right ID, good proof, already used"); continue
            if c["addr"] != src: say("now sends to", src[0])
            c["addr"], c["seen"] = src, k
        except TimeoutError: pass
        if time.time() > nxt and conns[ID]["addr"]:
            n += 1; nxt = time.time() + .5; s.sendto(f"private line {n}".encode(), conns[ID]["addr"])
elif sys.argv[1] == "phone":
    s.sendto(packet(0), SRV); listen(3.1)          # joins on Wi-Fi, then the lab moves it
    s.sendto(packet(1), SRV); say("says hello from its new address"); listen(9)
else:                                               # the stranger overheard the phone's packets
    time.sleep(6 - (time.time() - T0)); say("sends the ID it overheard"); s.sendto(packet(9, b"guess"), SRV)
    if PROOF: s.sendto(packet(1), SRV)              # and replays the phone's real packet, byte for byte
    listen(9)
