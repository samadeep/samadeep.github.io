"""ticker.py server|phone: the phone sends "line N" every half second, the server answers "got line N"."""
import socket, sys, threading, time
T0 = time.time()
def say(*a): print(f"{time.time()-T0:6.1f}s", *a, flush=True)
proto = 262 if "--mptcp" in sys.argv else 0
if sys.argv[1] == "server":
    s = socket.socket(socket.AF_INET, socket.SOCK_STREAM, proto); s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    s.bind(("10.0.9.9", 7000)); s.listen()
    c, peer = s.accept(); say("connection from", peer)
    try:
        while b := c.recv(4096):
            for l in b.decode().split("\n")[:-1]: say("server read", l); c.sendall(f"got {l}\n".encode())
        say("server: connection closed")
    except OSError as e: say("server:", type(e).__name__, e)
else:
    c = socket.socket(socket.AF_INET, socket.SOCK_STREAM, proto); c.connect(("10.0.9.9", 7000)); say("connected from", c.getsockname())
    def rx():
        try:
            while b := c.recv(4096): say("phone read", b.decode().strip().replace("\n", " | "))
            say("phone: connection closed")
        except OSError as e: say("phone read failed:", type(e).__name__, e)
    threading.Thread(target=rx, daemon=True).start()
    n = 0; end = time.time() + float(sys.argv[2])
    try:
        while time.time() < end: n += 1; c.sendall(f"line {n}\n".encode()); time.sleep(.5)
    except OSError as e: say(f"phone send failed at line {n}:", type(e).__name__, e)
