# QUIC through the same move, then an enemy with the right connection ID. Needs: pip install aioquic
[ -f cert.pem ] || openssl req -x509 -newkey rsa:2048 -nodes -keyout key.pem -out cert.pem -days 30 -subj /CN=lab 2>/dev/null
. ./net.sh; net_up; mkdir -p raw; rm -rf raw/qlog
in_ns base tcpdump -l --immediate-mode -tt -n -x -i eth0 udp port 7443 > raw/quic-dump.txt 2>/dev/null & D=$!; sleep .5
in_ns base python3 quic.py base > raw/quic-base.txt 2>&1 & S=$!; sleep 1
export T0=$(date +%s.%N); in_ns plane python3 quic.py plane 9.5 > raw/quic-plane.txt 2>&1 & P=$!; sleep 3
move; echo "$(date +%s.%N) $T0" | awk '{printf "%6.1fs plane crosses into net B\n",$1-$2}'; sleep 2; echo "$(date +%s.%N) $T0" | awk '{printf "%6.1fs enemy tries\n",$1-$2}'; in_ns enemy python3 quic-enemy.py; wait $P; sleep .3; kill $S $D; wait 2>/dev/null; net_down; cat raw/quic-plane.txt; python3 quic-report.py
