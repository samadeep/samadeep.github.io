# Radia Perlman's plan, June 1980: the plane keeps one address of its own (10.0.7.7), and the gateway sends a
# copy of every packet to both ground nets, because it can't know which one the plane is over.
# both.sh crosses once, --zigzag crosses every second, --enemy lets the enemy try.
. ./net.sh; net_up; mkdir -p raw; F=raw/both${1:-}.txt; : > $F; own_address
in_ns router nft -f - <<'N'
table ip perlman {
  counter from_base { }
  counter into_net_a { }
  counter into_net_b { }
  chain copy { type filter hook prerouting priority mangle; iif "r-base" ip daddr 10.0.7.7 counter name from_base dup to 10.0.2.2 device "r-netb"; }
  chain count { type filter hook postrouting priority 0; ip daddr 10.0.7.7 oif "r-neta" counter name into_net_a; ip daddr 10.0.7.7 oif "r-netb" counter name into_net_b; }
}
N
flight both "$1"
