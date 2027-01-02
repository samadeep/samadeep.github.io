#!/bin/bash
# Disk-bound: Postgres 16 in a 1.2 GB memory cgroup, 5.9 GB table, so about 28 of each query's 32 rows come from the real disk.
cd "$(dirname "$0")"; ./db.sh stop 16 2>/dev/null
CG=/sys/fs/cgroup/memory/pglab; mkdir -p $CG; echo $((1200<<20)) > $CG/memory.limit_in_bytes
sync; echo 3 > /proc/sys/vm/drop_caches
( export PRELOAD="${1:-}"; echo $BASHPID > $CG/cgroup.procs; ./db.sh start 16 5416 0,1 -c shared_buffers=256MB )
psql -h 127.0.0.1 -p 5416 -U postgres -Atc "select count(*) from (select id from big where id between 1 and 6000000) s" >/dev/null  # index into cache
