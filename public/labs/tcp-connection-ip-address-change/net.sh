in_ns() { local n=$1; shift; ip netns exec $n "$@"; }
# net.sh: one plane, two ground nets, one base, one enemy radio. Needs root.
#   plane  neta 10.0.1.2   netb 10.0.2.2      base 10.0.9.9      enemy 10.0.3.3
net_up() {
  net_down
  for n in plane router base enemy; do ip netns add $n; ip -n $n link set lo up; done
  link() { ip link add $2 netns $1 type veth peer name $3 netns router
           in_ns $1 ethtool -K $2 tx off >/dev/null; in_ns router ethtool -K $3 tx off >/dev/null  # real checksums on the wire
           ip -n $1 link set $2 up; ip -n router link set $3 up; ip -n router addr add $4 dev $3; }
  link plane neta r-neta 10.0.1.1/24
  link plane netb r-netb 10.0.2.1/24
  link enemy eth0 r-enemy 10.0.3.1/24
  link base eth0 r-base 10.0.9.1/24
  ip netns exec router sysctl -qw net.ipv4.ip_forward=1
  ip -n base addr add 10.0.9.9/24 dev eth0;   ip -n base route add default via 10.0.9.1
  ip -n enemy addr add 10.0.3.3/24 dev eth0; ip -n enemy route add default via 10.0.3.1
  ip -n plane link set netb down
  ip -n plane addr add 10.0.1.2/24 dev neta;    ip -n plane route add default via 10.0.1.1
}
net_down() { for n in plane router base enemy; do ip netns del $n 2>/dev/null || true; done; }
# Fly out of net A and into net B: the old address is gone, a new one arrives.
move() {
  ip -n plane addr del 10.0.1.2/24 dev neta; ip -n plane link set neta down
  ip -n plane link set netb up; ip -n plane addr add 10.0.2.2/24 dev netb
  ip -n plane route replace default via 10.0.2.1
}
# The two 1980 plans give the plane an address of its own, 10.0.7.7, that no ground net owns.
own_address() {
  ip -n plane addr add 10.0.7.7/32 dev lo; ip -n plane route replace default via 10.0.1.1 src 10.0.7.7
  in_ns plane sysctl -qw net.ipv4.conf.all.rp_filter=0; in_ns router sysctl -qw net.ipv4.conf.all.rp_filter=0
  ip -n router route add 10.0.7.7 via 10.0.1.2 dev r-neta
}
over() {   # over a|b: be in reach of one ground net only
  if [ $1 = a ]; then local on=neta off=netb n=1; else local on=netb off=neta n=2; fi
  ip -n plane link set $off down; ip -n plane link set $on up; ip -n plane addr replace 10.0.$n.2/24 dev $on
  ip -n plane route replace default via 10.0.$n.1 src 10.0.7.7; WHERE=$1
}
# flight both|lookup [--zigzag|--enemy]: the base sends an order every half second while the plane crosses
flight() {
  export T0=$(date +%s.%N); local plan=$1 legs="b"; [ "$2" = --zigzag ] && legs="b a b a b a b"
  in_ns router tcpdump -l --immediate-mode -n -S -i r-base tcp > raw/air.txt 2>/dev/null & local D=$!; sleep .4; T0=$(date +%s.%N)
  in_ns base python3 orders.py base 10 >> $F & sleep .3; in_ns plane python3 orders.py plane 10 10.0.7.7 4 >> $F & local P=$!; sleep 1.7
  for to in $legs; do
    over $to; echo "$(date +%s.%N) $T0 $to" | awk '{printf "%5.1fs plane  crosses into net %s\n",$1-$2,toupper($3)}' >> $F
    if [ $plan = lookup ]; then ( sleep $LAG; n=1; r=r-neta; [ $to = b ] && n=2 && r=r-netb; ip -n router route replace 10.0.7.7 via 10.0.$n.2 dev $r
      echo "$(date +%s.%N) $T0 $to" | awk '{printf "%5.1fs base   learns the plane is in net %s\n",$1-$2,toupper($3)}' >> $F ) & fi
    sleep 1
  done
  if [ "$2" = --enemy ]; then sleep 3; mute_enemy
    if [ $plan = lookup ]; then      # nobody checks who is reporting
      ip -n enemy addr add 10.0.7.7/32 dev lo; ip -n router route replace 10.0.7.7 via 10.0.3.3 dev r-enemy
      echo "$(date +%s.%N) $T0" | awk '{printf "%5.1fs enemy  tells the directory: the plane is here\n",$1-$2}' >> $F; in_ns enemy python3 listen.py 3 --as-plane >> $F
    else in_ns enemy python3 listen.py 2 >> $F; fi
  fi
  wait $P; kill $D; sort -n $F; [ $plan = both ] && in_ns router nft list counters | paste - - - - - - - - - - - | grep -o 'counter [a-z_]* {[^}]*packets [0-9]*' | tr -s '\t {' ' '; net_down
}
# The enemy speaks through hand-made packets, so its own kernel must not hang up on a call it never opened.
mute_enemy() { in_ns enemy nft 'add table ip q; add chain ip q o { type filter hook output priority 0; }; add rule ip q o tcp flags & rst == rst drop'; }
