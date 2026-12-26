#!/bin/bash
# The disk's own knee: 8 kB random reads, O_DIRECT, N independent blocking readers (what N Postgres backends look like).
[ -f /var/lib/pglab/fio.dat ] || fio --name=lay --filename=/var/lib/pglab/fio.dat --size=6G --rw=write --bs=1M --direct=1 --output-format=terse >/dev/null
for n in 1 2 4 8 16 32 64 128; do fio --name=r --filename=/var/lib/pglab/fio.dat --size=6G --rw=randread --bs=8k --direct=1 --ioengine=psync --numjobs=$n --time_based --runtime=4 --group_reporting --randrepeat=0 --output-format=json | python3 -c "
import json,sys; j=json.load(sys.stdin)['jobs'][0]['read']; print(f'readers $n iops {j[\"iops\"]:.0f} mean_ms {j[\"clat_ns\"][\"mean\"]/1e6:.3f} p99_ms {j[\"clat_ns\"][\"percentile\"][\"99.000000\"]/1e6:.3f}')"; done
