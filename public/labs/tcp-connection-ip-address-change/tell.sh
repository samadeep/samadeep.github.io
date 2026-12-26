# Stock TCP at both ends. After the move, both ends are told one fact: 10.0.1.2 now lives at 10.0.2.2.
. ./net.sh; net_up; mkdir -p raw
in_ns server tcpdump -l --immediate-mode -tt -n -i eth0 tcp > raw/tell-dump.txt 2>/dev/null & D=$!; sleep .5
in_ns server python3 ticker.py server > raw/tell-server.txt & S=$!; sleep .4
in_ns phone python3 ticker.py phone 14 > raw/tell-phone.txt & P=$!; sleep 3
move; ip -n phone addr add 10.0.1.2/32 dev lo      # the phone's socket may keep its old name
sleep 4
in_ns server ss -tn | sed 's/^/before: /'
in_ns phone nft -f - <<'N'
table ip where {
  chain out { type route hook output priority raw; ip saddr 10.0.1.2 ip daddr 10.0.9.9 ip saddr set 10.0.2.2; }
  chain in  { type filter hook prerouting priority raw; ip saddr 10.0.9.9 ip daddr 10.0.2.2 ip daddr set 10.0.1.2; }
}
N
in_ns server nft -f - <<'N'
table ip where {
  chain in  { type filter hook prerouting priority raw; ip saddr 10.0.2.2 ip saddr set 10.0.1.2; }
  chain out { type route hook output priority raw; ip daddr 10.0.1.2 ip daddr set 10.0.2.2; }
}
N
echo "told at $(date +%s.%N | cut -c1-14)"
wait $P; in_ns server ss -tn | sed 's/^/after:  /'; kill $S $D 2>/dev/null; wait 2>/dev/null; net_down
grep read raw/tell-phone.txt | sed -n '1,30p'; tail -4 raw/tell-dump.txt
