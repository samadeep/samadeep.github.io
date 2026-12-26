"""giveup.py server|phone: both sides keep sending. Prints when each side gives up on the connection."""
import socket, sys, threading, time
T0 = time.time()
def say(*a): print(f"{time.time()-T0:7.1f}s", sys.argv[1], *a, flush=True)
if sys.argv[1] == "server":
    s = socket.socket(); s.bind(("10.0.9.9", 7000)); s.listen(); c, p = s.accept()
else: c = socket.create_connection(("10.0.9.9", 7000))
say("established")
def rx():
    n = 0; last = time.time()
    try:
        while b := c.recv(4096): n += len(b); last = time.time()
        say("peer closed")
    except OSError as e: say("recv:", type(e).__name__, e, f"(last byte read {time.time()-last:.1f}s earlier)")
threading.Thread(target=rx, daemon=True).start()
try:
    while True: c.sendall(b"line\n"); time.sleep(1)
except OSError as e: say("send:", type(e).__name__, e); time.sleep(1)
