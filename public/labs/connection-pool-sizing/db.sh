#!/bin/bash
# db.sh init|start|stop <version> [port] [cores] [extra -c opts...]   Postgres pinned to a set of cores.
set -e
L=$(cd "$(dirname "$0")" && pwd); act=$1; v=$2; port=${3:-5416}; cores=${4:-0,1}; shift $(( $#<4 ? $# : 4 )) || true
case $v in *) B=${PGBIN:-/usr/lib/postgresql/$v/bin};; esac
D=/var/lib/pglab/$v
mkdir -p /var/lib/pglab; chown postgres /var/lib/pglab
case $act in
 init) su postgres -c "$B/initdb -D $D -U postgres --auth=trust -E UTF8 --locale=C" >/dev/null
   cat >> $D/postgresql.conf <<C
listen_addresses='127.0.0.1'
unix_socket_directories='/tmp'
shared_buffers=512MB
max_connections=300
checkpoint_timeout=30min
autovacuum=off
C
    ;;
 start) taskset -c $cores su postgres -c "${PRELOAD:-} $B/pg_ctl -D $D -w -l $D/log -o '-p $port $*' start" >/dev/null; echo "up $v on cores $cores port $port";;
 stop) su postgres -c "$B/pg_ctl -D $D -w -m fast stop" >/dev/null;;
esac
