# Multipath TCP, as shipped in Linux. The phone leaves Wi-Fi first and only then gets the new address.
. ./net.sh; net_up; mkdir -p raw
for n in phone server; do in_ns $n sysctl -qw net.mptcp.enabled=1; in_ns $n ip mptcp limits set subflows 2 add_addr_accepted 2; done
in_ns server tcpdump -l --immediate-mode -tt -n -i eth0 tcp > raw/mptcp-dump.txt 2>/dev/null & D=$!; sleep .5
in_ns server python3 ticker.py server --mptcp > raw/mptcp-server.txt & S=$!; sleep .4
in_ns phone python3 ticker.py phone 16 --mptcp > raw/mptcp-phone.txt & P=$!; sleep 3
move; in_ns phone ip mptcp endpoint add 10.0.2.2 dev 5g subflow; echo moved
sleep 10; in_ns phone ss -Mni; in_ns phone ss -tn; wait $P; kill $S $D 2>/dev/null; wait 2>/dev/null; net_down
cat raw/mptcp-phone.txt; grep -E "mptcp.*(capable|join)" raw/mptcp-dump.txt | head -12
