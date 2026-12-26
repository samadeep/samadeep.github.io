# QUIC through the same move, then a stranger with the right connection ID. Needs: pip install aioquic
[ -f cert.pem ] || openssl req -x509 -newkey rsa:2048 -nodes -keyout key.pem -out cert.pem -days 30 -subj /CN=lab 2>/dev/null
. ./net.sh; net_up; mkdir -p raw; rm -rf raw/qlog
in_ns server tcpdump -l --immediate-mode -tt -n -x -i eth0 udp port 7443 > raw/quic-dump.txt 2>/dev/null & D=$!; sleep .5
in_ns server python3 quic.py server > raw/quic-server.txt 2>&1 & S=$!; sleep 1
in_ns phone python3 quic.py phone 8 > raw/quic-phone.txt 2>&1 & P=$!; sleep 4
echo "moving, last line read: $(tail -1 raw/quic-phone.txt)"; move; sleep 2; in_ns stranger python3 quic-stranger.py; wait $P; sleep .3; kill $S $D; wait 2>/dev/null; net_down; cat raw/quic-phone.txt; python3 quic-report.py
