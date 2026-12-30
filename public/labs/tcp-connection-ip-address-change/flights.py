"""flights.py: turn results/*.txt into src/data/flights.json, the data behind the post's replay figure.

For each flight: every order as [sent, read, who], in seconds from the moment the plane crosses, and when the enemy tries.
"who" is null for an order that nobody was seen to read."""
import json, pathlib, re
here = pathlib.Path(__file__).parent; out = here.parents[2] / "src/data/flights.json"
RUNS = [("ports--today", "Leave TCP alone", "the rule since 1974"), ("ports", "Forget the address", "London, Sept 1979"),
        ("lookup--enemy", "Ask a directory", "March 1980, a 1.5 s lookup"), ("both--enemy", "Send to both nets", "June 1980, every packet twice"),
        ("quic", "Name the call, and lock it", "QUIC, 2021")]
runs = []
for f, name, when in RUNS:
    t = (here / "results" / f"{f}.txt").read_text(); num = lambda p: float(re.search(rf"^\s*([\d.]+)s {p}", t, re.M)[1])
    cross = num("plane +crosses"); enemy = num("enemy +(?:tries|sends one packet|tells the directory)"); read = {}
    for s, who, rest in re.findall(r"^\s*([\d.]+)s (plane|enemy) +reads? (.*)$", t, re.M):
        for n in re.findall(r"(?:order|line) (\d+)", rest): read[int(n)] = (float(s), who)
    first = num("base +connection") if f != "quic" else min(read.values())[0]
    total = int(re.search(r"sent (\d+) orders", t)[1]) if f != "quic" else max(read)
    orders = []
    for n in range(1, total + 1):
        s = first + .5 * (n - 1); r, who = read.get(n, (None, None))
        orders.append([round(s - cross, 1), round(max(r, s) - cross, 1) if r else None, who])
    runs.append(dict(name=name, when=when, enemy=round(enemy - cross, 1), orders=orders))
name = re.search(r"carry connection ID (\w{4})", (here / "results/quic.txt").read_text())[1]
out.write_text(json.dumps(dict(quicName=name, runs=runs), indent=1).replace("\n    ", " ").replace("\n   ]", " ]") + "\n")
for r in runs: print(r["name"], "| plane", sum(o[2] == "plane" for o in r["orders"]), "enemy", sum(o[2] == "enemy" for o in r["orders"]), "nobody", sum(o[2] is None for o in r["orders"]), "| enemy at", r["enemy"], r["orders"][5:9])
