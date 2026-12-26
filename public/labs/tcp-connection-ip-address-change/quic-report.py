"""Read the capture and the server's log: which connection IDs came from which address, and what the server did."""
import collections, glob, json, re
seen = collections.Counter()
for b in re.split(r"\n(?=\d+\.\d+ IP )", open("raw/quic-dump.txt").read()):
    m = re.search(r"IP (10\.0\.[0-9.]+)\.\d+ > 10\.0\.9\.9", b.split("\n")[0])
    if m:
        p = bytes.fromhex("".join(re.findall(r"0x[0-9a-f]+:\s+([0-9a-f ]+)", b)).replace(" ", ""))[28:]
        if not p[0] & 0x80: seen[m[1], p[1:9].hex()] += 1          # short header: 1 byte, then the 8-byte ID
for (ip, cid), n in seen.items(): print(f"{n:3} packets from {ip:9} carry connection ID {cid}")
ev = json.load(open(glob.glob("raw/qlog/*")[0]))["traces"][0]["events"]; t0 = ev[0]["time"]
for e in ev:
    fr = [f["frame_type"] for f in e["data"].get("frames", []) if "path" in f["frame_type"]]
    if fr or "dropped" in e["name"]: print(f"server at {(e['time']-t0)/1000:.3f}s: {e['name'].split(':')[1]} {' '.join(fr)}{e['data'].get('trigger', '')}")
