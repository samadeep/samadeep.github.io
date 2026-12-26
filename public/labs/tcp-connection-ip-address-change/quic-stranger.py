"""Send the server (1) a forged packet carrying the phone's connection ID and (2) a byte-for-byte copy of a real one."""
import os, re, socket
pk = []
for block in re.split(r"\n(?=\d+\.\d+ IP )", open("raw/quic-dump.txt").read()):
    h = block.split("\n")[0]
    if " IP 10.0.2.2." in h: pk.append(bytes.fromhex("".join(re.findall(r"0x[0-9a-f]+:\s+([0-9a-f ]+)", block)).replace(" ", ""))[28:])
real = pk[-1]; dcid = real[1:9]
s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
s.sendto(real[:9] + os.urandom(40), ("10.0.9.9", 7443)); s.sendto(real, ("10.0.9.9", 7443)); s.settimeout(1.5)
print("sent the phone's connection ID", dcid.hex(), "twice: once forged, once copied whole")
try: print("server answered", len(s.recv(2000)), "bytes")
except TimeoutError: print("server answered nothing")
