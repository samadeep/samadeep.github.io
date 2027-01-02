"""agg.py <raw file>: median (and quartiles) over repeats for each workload/pool."""
import re, sys, statistics as st, collections
rows = collections.defaultdict(list)
for l in open(sys.argv[1]):
    m = re.match(r'(\w+) (.*?) \| tps (\d+) \| total mean ([\d.]+) p50 ([\d.]+) p95 ([\d.]+) p99 ([\d.]+) max [\d.]+ \| wait mean ([\d.]+) .*?\| db mean ([\d.]+) .*? p99 ([\d.]+) .*?dbcpu (\d+)% .*?ctxsw/s (\d+) \| sessions: cpu ([\d.]+) io ([\d.]+) commit ([\d.]+) lock ([\d.]+) client ([\d.]+) idle-in-tx ([\d.]+) idle ([\d.]+) \| pending ([\d.]+)', l)
    if m: rows[(m[1], m[2])].append([float(x) for x in m.groups()[2:]])
names = 'tps total_mean p50 p95 p99 wait_mean db_mean db_p99 dbcpu ctxsw s_cpu s_io s_commit s_lock s_client s_idletx s_idle pending'.split()
key = lambda k: (k[0], [int(x) for x in re.findall(r'\d+', k[1])])
print('workload'.ljust(30), 'n ', 'tps(q1-q3)'.ljust(18), *[n.rjust(9) for n in names[1:]])
for k in sorted(rows, key=key):
    v = list(zip(*rows[k])); q = st.quantiles(v[0], n=4) if len(v[0]) > 1 else [v[0][0]] * 3
    print((k[0] + ' ' + k[1]).ljust(30), len(v[0]), f'{st.median(v[0]):.0f} ({q[0]:.0f}-{q[2]:.0f})'.ljust(18), *[f'{st.median(x):9.2f}' for x in v[1:]])
