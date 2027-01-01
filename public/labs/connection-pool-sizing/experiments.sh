#!/bin/bash
# Every experiment in the post, in order. Run setup.sh first, then ./experiments.sh <name>. Client on cores 2 and 3.
cd "$(dirname "$0")"; PSQL="psql -q -h 127.0.0.1 -p 5416 -U postgres"
case $1 in
 burst)   ./run.sh burst.txt 2,3 mode=burst rows=100000 pools=1,2,4,20,100 reps=5;;
 cached)  ./run.sh cpu-2core.txt 2,3 work=cpu pools=1,2,3,4,5,6,8,10,20,50,100,200 reps=9 secs=2.5 warm=0.7; python3 agg.py raw/cpu-2core.txt;;
 ssd)     $PSQL -f big.sql; ./fio.sh; ./disk.sh; ./run.sh disk-ssd.txt 2,3 work=disk bigRows=6000000 bigReads=32 pools=1,2,4,5,8,12,16,20,30,50,100,200 reps=5 secs=2.5 warm=1; python3 agg.py raw/disk-ssd.txt;;
 slow)    ./disk.sh "LD_PRELOAD=$PWD/shim/slowread.so READ_DELAY_US=1000"
          ./run.sh disk-1ms.txt 2,3 work=disk bigRows=6000000 bigReads=32 threads=400 pools=1,4,8,20,50,100,150,200,250 reps=3 secs=3 warm=1.5; python3 agg.py raw/disk-1ms.txt;;
 capped)  ./disk.sh "LD_PRELOAD=$PWD/shim/slowread.so READ_DELAY_US=1000"; ./iops.sh 3000
          ./run.sh disk-1ms-3000iops.txt 2,3 work=disk bigRows=6000000 bigReads=32 threads=50 pools=1,2,3,4,5,6,8,20,100 reps=2 secs=4 warm=1; python3 agg.py raw/disk-1ms-3000iops.txt;;
 find)    ./run.sh find.txt 2,3 mode=find ${2:-work=cpu} threads=200 reps=1 secs=4 warm=1;;   # start at 2 x cores and double; for the disk: load big.sql, ./disk.sh, then find "work=disk bigRows=6000000 bigReads=32"
 reports) MAIN=Options ./run.sh opt-reports.txt 2,3 exp=reports secs=8 reps=3;;
 hold)    ./run.sh opt-hold.txt 2,3 mode=open work=hold holdMs=50 rate=300 secs=6 reps=1 pools=4,20,100 sloMs=500
          ./run.sh opt-hold.txt 2,3 mode=open work=hold holdMs=50 releaseFirst=1 rate=300 secs=6 reps=1 pools=4 sloMs=500;;
 timeout) for t in 30000 1000 250; do ./run.sh opt-timeout.txt 2,3 mode=open work=cpu rate=4000 secs=6 reps=3 pools=4 sloMs=1000 connectionTimeout=$t; done;;
 nested|killed) MAIN=Options ./run.sh opt-$1.txt 2,3 exp=$1;;
 connect) MAIN=Options ./run.sh opt-connect.txt 2,3 exp=connect user=postgres;;
 pods)    $PSQL -c "create role app login password 'x'" -c "grant all on all tables in schema public to app" -c "alter system set max_connections = 100"; ./db.sh stop 16; ./db.sh start 16 5416 0,1
          chmod a+rx . && taskset -c 2,3 su postgres -s /bin/bash -c "pgbouncer -d pgbouncer.ini"; sleep 1
          MAIN=Options ./run.sh opt-pods.txt 2,3 exp=pods layouts=10x20 podGapMs=700 url=jdbc:postgresql://127.0.0.1:5416/postgres
          for port in 5416 6432; do MAIN=Options ./run.sh opt-pods.txt 2,3 exp=pods layouts=10x20 url=jdbc:postgresql://127.0.0.1:$port/postgres; done;;
 *) sed -n 's/^ \([a-z|]*\)).*/\1/p' "$0";;
esac
