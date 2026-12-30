# The September 1979 proposal, on stock Linux TCP: know a connection by its two port numbers and nothing else.
# ports.sh runs it with the enemy listening. ports.sh --today is the control: same flight, same enemy, today's rule.
. ./net.sh; net_up; mkdir -p raw; export T0=$(date +%s.%N); F=raw/ports${1:-}.txt; : > $F
if [ "$1" != --today ]; then in_ns base nft -f - <<'N'
table ip sept79 {
  map lastseen { type inet_service : ipv4_addr; flags dynamic; size 1024; }
  chain in  { type filter hook prerouting priority raw; tcp dport 7000 delete @lastseen { tcp sport : ip saddr };
              tcp dport 7000 add @lastseen { tcp sport : ip saddr } ip saddr set 10.0.1.2; }
  chain out { type route hook output priority raw; tcp sport 7000 ip daddr set tcp dport map @lastseen; }
}
N
fi
in_ns router tcpdump -l --immediate-mode -n -S -i r-base tcp > raw/air.txt 2>/dev/null & D=$!; sleep .5; export T0=$(date +%s.%N)
in_ns base python3 orders.py base 8.5 >> $F & sleep .3; in_ns plane python3 orders.py plane 8.5 10.0.1.2 3.5 >> $F & P=$!; sleep 2.7
move; ip -n plane addr add 10.0.1.2/32 dev lo; echo "$(date +%s.%N) $T0" | awk '{printf "%5.1fs plane  crosses into net B\n",$1-$2}' >> $F
in_ns plane nft -f - <<'N'
table ip cross {
  chain out { type route hook output priority raw; ip daddr 10.0.9.9 tcp dport 7000 ip saddr set 10.0.2.2; }
  chain in  { type filter hook prerouting priority raw; ip saddr 10.0.9.9 ip daddr 10.0.2.2 ip daddr set 10.0.1.2; }
}
N
sleep 2; mute_enemy; in_ns enemy python3 listen.py 3 >> $F; wait $P; kill $D; wait 2>/dev/null; net_down; sort -n $F
