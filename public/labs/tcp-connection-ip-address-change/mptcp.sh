# Multipath TCP, as shipped in Linux. The plane leaves net A first and only then gets the new address.
. ./net.sh; net_up; mkdir -p raw
for n in plane base; do in_ns $n sysctl -qw net.mptcp.enabled=1; in_ns $n ip mptcp limits set subflows 2 add_addr_accepted 2; done
in_ns base tcpdump -l --immediate-mode -tt -n -i eth0 tcp > raw/mptcp-dump.txt 2>/dev/null & D=$!; sleep .5
in_ns base python3 ticker.py base --mptcp > raw/mptcp-base.txt & S=$!; sleep .4
in_ns plane python3 ticker.py plane 16 --mptcp > raw/mptcp-plane.txt & P=$!; sleep 3
move; in_ns plane ip mptcp endpoint add 10.0.2.2 dev netb subflow; echo moved
sleep 10; in_ns plane ss -Mni; in_ns plane ss -tn; wait $P; kill $S $D 2>/dev/null; wait 2>/dev/null; net_down
cat raw/mptcp-plane.txt; grep -E "mptcp.*(capable|join)" raw/mptcp-dump.txt | head -12
