#!/bin/bash
# Needs: Ubuntu/Debian as root, postgresql-16, a JDK 21+, 4 or more cores. Downloads the pool and the driver, builds, creates the database.
set -e; cd "$(dirname "$0")"; mkdir -p jars out shim raw
M=https://repo1.maven.org/maven2
for u in com/zaxxer/HikariCP/7.1.0/HikariCP-7.1.0.jar org/postgresql/postgresql/42.7.15/postgresql-42.7.15.jar org/slf4j/slf4j-api/2.0.17/slf4j-api-2.0.17.jar org/slf4j/slf4j-simple/2.0.17/slf4j-simple-2.0.17.jar; do [ -s jars/$(basename $u) ] || curl -fsS -o jars/$(basename $u) $M/$u; done
javac -cp 'jars/*' -d out *.java
gcc -O2 -shared -fPIC -o shim/slowread.so slowread.c -ldl
./db.sh init 16; ./db.sh start 16 5416 0,1                       # Postgres lives on cores 0 and 1
P="psql -q -h 127.0.0.1 -p 5416 -U postgres"; $P -f schema.sql
$P -c "alter system set max_parallel_workers_per_gather = 0" -c "select pg_reload_conf()" > /dev/null
echo ready
