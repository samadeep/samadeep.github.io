#!/bin/bash
# iops.sh <limit>: cap the running Postgres (all backends, present and future) at <limit> read IOPS, like a provisioned cloud volume.
CG=/sys/fs/cgroup/blkio/pglab; mkdir -p $CG; echo "$(cat /sys/class/block/${DISK:-vda}/dev) $1" > $CG/blkio.throttle.read_iops_device
for p in $(pgrep -x postgres); do echo $p > $CG/cgroup.procs 2>/dev/null; done; cat $CG/blkio.throttle.read_iops_device
