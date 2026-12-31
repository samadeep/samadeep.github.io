"""orders.py base|plane <seconds> [plane-ip checkin]: the base sends "order N" every half second over TCP, the plane reads them.
The plane checks in once, at second <checkin>, with one line of its own. Give 99 to keep it quiet."""
import os, socket, sys, time
T0 = float(os.environ.get("T0", time.time())); end = time.time() + float(sys.argv[2])
def say(*a): print(f"{time.time()-T0:5.1f}s {sys.argv[1]:6}", *a, flush=True)
if sys.argv[1] == "base":
    s = socket.socket(); s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1); s.bind(("10.0.9.9", 7000)); s.listen()
    c, peer = s.accept(); c.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1); say("connection from", peer[0], "port", peer[1]); n = 0
    try:
        while time.time() < end: n += 1; c.sendall(f"order {n}\n".encode()); time.sleep(.5)
    except OSError as e: say("send:", type(e).__name__, e)
    say("sent", n, "orders"); os._exit(0)
c = socket.socket(); c.bind((sys.argv[3], 42000)); c.connect(("10.0.9.9", 7000)); c.settimeout(.1); checkin = float(sys.argv[4])
while time.time() < end:
    if checkin and time.time() - T0 > checkin: c.sendall(b"still here\n"); say("checks in: still here"); checkin = 0
    try: b = c.recv(4096)
    except TimeoutError: continue
    except OSError as e: say("recv:", type(e).__name__, e); break
    if not b: say("connection closed"); break
    say("reads", b.decode().strip().replace("\n", " | "))
os._exit(0)
