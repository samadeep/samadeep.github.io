# An ordinary program, left alone: the phone changes address and nobody is told.
. ./net.sh; net_up; mkdir -p raw
in_ns server python3 ticker.py server > raw/move-server.txt & S=$!
sleep .5
in_ns router tcpdump -l --immediate-mode -tt -n -i any tcp > raw/move-dump.txt 2>/dev/null & D=$!
sleep .7
in_ns phone python3 ticker.py phone 25 > raw/move-phone.txt & P=$!
sleep 3; echo "--- move"; move; in_ns phone ip -br addr
sleep 20
echo "--- phone ss"; in_ns phone ss -tnoi | tail -n +1; echo "--- server ss"; in_ns server ss -tnoi
in_ns phone nstat -az | grep -iE "OutNoRoute|OutDiscard|RetransSegs"
kill $D $P $S; wait 2>/dev/null; tail -5 raw/move-phone.txt; tail -4 raw/move-server.txt; tail -20 raw/move-dump.txt; net_down
