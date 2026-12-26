in_ns() { local n=$1; shift; ip netns exec $n "$@"; }
# net.sh: one phone, two access networks, one server, one stranger. Needs root.
#   phone  wifi 10.0.1.2   5g 10.0.2.2      server 10.0.9.9      stranger 10.0.3.3
net_up() {
  net_down
  for n in phone router server stranger; do ip netns add $n; ip -n $n link set lo up; done
  link() { ip link add $2 netns $1 type veth peer name $3 netns router
           in_ns $1 ethtool -K $2 tx off >/dev/null; in_ns router ethtool -K $3 tx off >/dev/null  # real checksums on the wire
           ip -n $1 link set $2 up; ip -n router link set $3 up; ip -n router addr add $4 dev $3; }
  link phone wifi r-wifi 10.0.1.1/24
  link phone 5g r-5g 10.0.2.1/24
  link stranger eth0 r-str 10.0.3.1/24
  link server eth0 r-srv 10.0.9.1/24
  ip netns exec router sysctl -qw net.ipv4.ip_forward=1
  ip -n server addr add 10.0.9.9/24 dev eth0;   ip -n server route add default via 10.0.9.1
  ip -n stranger addr add 10.0.3.3/24 dev eth0; ip -n stranger route add default via 10.0.3.1
  ip -n phone link set 5g down
  ip -n phone addr add 10.0.1.2/24 dev wifi;    ip -n phone route add default via 10.0.1.1
}
net_down() { for n in phone router server stranger; do ip netns del $n 2>/dev/null || true; done; }
# Leave the Wi-Fi, join the mobile network: the old address is gone, a new one arrives.
move() {
  ip -n phone addr del 10.0.1.2/24 dev wifi; ip -n phone link set wifi down
  ip -n phone link set 5g up; ip -n phone addr add 10.0.2.2/24 dev 5g
  ip -n phone route replace default via 10.0.2.1
}
