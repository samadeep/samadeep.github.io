"""quic.py server|phone [seconds]: the same numbered lines over QUIC (aioquic). Nothing here mentions moving."""
import asyncio, os, ssl, sys, time
from aioquic.asyncio import connect, serve
from aioquic.quic.configuration import QuicConfiguration
from aioquic.quic.logger import QuicFileLogger
T0 = time.time()
def say(*a): print(f"{time.time()-T0:6.1f}s", *a, flush=True)
async def server():
    cfg = QuicConfiguration(is_client=False, alpn_protocols=["lines"], quic_logger=QuicFileLogger("raw/qlog")); cfg.load_cert_chain("cert.pem", "key.pem")
    async def echo(r, w):
        while l := await r.readline(): say("server read", l.decode().strip()); w.write(b"got " + l)
    await serve("10.0.9.9", 7443, configuration=cfg, stream_handler=lambda r, w: asyncio.ensure_future(echo(r, w))); await asyncio.sleep(3600)
async def phone(secs):
    cfg = QuicConfiguration(is_client=True, alpn_protocols=["lines"], verify_mode=ssl.CERT_NONE)
    async with connect("10.0.9.9", 7443, configuration=cfg) as c:
        r, w = await c.create_stream(); say("connected")
        async def rx():
            while l := await r.readline(): say("phone read", l.decode().strip())
        t = asyncio.ensure_future(rx())
        for n in range(1, int(secs * 2) + 1): w.write(f"line {n}\n".encode()); await asyncio.sleep(.5)
        t.cancel()
os.makedirs("raw/qlog", exist_ok=True)
asyncio.run(server() if sys.argv[1] == "server" else phone(float(sys.argv[2])))
